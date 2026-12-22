require("reflect-metadata");
const { randomBytes, randomUUID, createHash } = require("node:crypto");
const test = require("node:test");
const assert = require("node:assert/strict");
const { ListenerHistoryService } = require("../dist/modules/auth/services/listener-history.service");
const { ListenerHistoryController } = require("../dist/modules/auth/listener-history.controller");
const token = randomBytes(32).toString("base64url");
const bearer = "Bearer " + token;
const hash = createHash("sha256").update(token).digest("hex");
const recordingId = randomUUID(), revision = randomUUID();
const env = { NODE_ENV: process.env.NODE_ENV, KODORO_LOCAL_EXPRESS_AUTH: process.env.KODORO_LOCAL_EXPRESS_AUTH };
test.before(() => { process.env.NODE_ENV="development"; process.env.KODORO_LOCAL_EXPRESS_AUTH="1"; });
test.after(() => {
  for (const [k,v] of Object.entries(env)) { if (v===undefined) delete process.env[k]; else process.env[k]=v; }
});
const status = n => error => error?.getStatus?.()===n;
function setup(...answers) {
  const calls=[];
  const database={getClient:()=>({$queryRaw:async(parts,...values)=>{
    calls.push({sql:parts.join("?"),values});
    const a=answers.shift();
    if (a instanceof Error) throw a;
    return a;
  }})};
  return {service:new ListenerHistoryService(database,{isConfigured:()=>true}),calls};
}
test("SQL gets only the authenticated session hash, recording ID and consent revision",async()=>{
  const {service,calls}=setup([{state:"OK",payload:{recorded:true,userId:"private"}}]);
  assert.deepEqual(await service.execute(bearer,{action:"RECORD",recordingId,revision}),{recorded:true});
  assert.deepEqual(calls[0].values,[hash,"RECORD",null,recordingId,revision]);
  assert.match(calls[0].sql,/kodoro_auth\.listener_history\(/);
});
test("rejects user IDs, client playback timestamps and demo recording IDs",async()=>{
  const {service,calls}=setup();
  for(const input of [
    {action:"READ",userId:recordingId},
    {action:"RECORD",recordingId,revision,playedAt:"2026-12-21T22:00:00Z"},
    {action:"RECORD",recordingId:"preview-1",revision},
  ]) await assert.rejects(service.execute(bearer,input),status(400));
  await assert.rejects(service.execute(undefined,{action:"READ"}),status(401));
  assert.throws(()=>new ListenerHistoryController(service).execute(bearer,"http://localhost:3001",{action:"READ"}),status(403));
  assert.equal(calls.length,0);
});
test("refuses disabled, stale and malformed responses",async()=>{
  const {service}=setup(
    [{state:"DISABLED"}],[{state:"STALE"}],[{state:"OK",payload:{enabled:true,revision,items:[]}}]
  );
  await assert.rejects(service.execute(bearer,{action:"RECORD",recordingId,revision}),status(403));
  await assert.rejects(service.execute(bearer,{action:"RECORD",recordingId,revision}),status(409));
  await assert.rejects(service.execute(bearer,{action:"PREFERENCE",enabled:false}),status(503));
});
