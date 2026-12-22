require("reflect-metadata");
const { randomBytes, randomUUID, createHash } = require("node:crypto");
const test = require("node:test");
const assert = require("node:assert/strict");
const { ListenerPlaylistsService } = require("../dist/modules/auth/services/listener-playlists.service");
const { ListenerPlaylistsController } = require("../dist/modules/auth/listener-playlists.controller");

const token = randomBytes(32).toString("base64url"), bearer = "Bearer " + token;
const hash = createHash("sha256").update(token).digest("hex");
const playlistId = randomUUID(), recordingId = randomUUID();
const saved = { NODE_ENV: process.env.NODE_ENV, KODORO_LOCAL_EXPRESS_AUTH: process.env.KODORO_LOCAL_EXPRESS_AUTH };
test.before(() => { process.env.NODE_ENV = "development"; process.env.KODORO_LOCAL_EXPRESS_AUTH = "1"; });
test.after(() => {
  for (const [key,value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});
const code = n => error => error?.getStatus?.() === n;
function setup(...responses) {
  const calls = [];
  const db = { getClient: () => ({ $queryRaw: async (parts,...values) => {
    calls.push({ sql: parts.join("?"), values });
    const response = responses.shift();
    if (response instanceof Error) throw response;
    return response;
  } }) };
  return { service: new ListenerPlaylistsService(db,{isConfigured:()=>true}), calls };
}

test("SQL receives only the session hash and typed action parameters", async () => {
  const {service,calls} = setup([{state:"OK",payload:{id:playlistId,userId:"private"}}]);
  assert.deepEqual(await service.execute(bearer,{action:"MOVE",playlistId,recordingId,position:2}),{id:playlistId});
  assert.deepEqual(calls[0].values,[hash,"MOVE",playlistId,recordingId,null,2]);
  assert.match(calls[0].sql,/kodoro_auth\.listener_playlist\(/);
});

test("rejects inserted identity, demo IDs and invalid positions before the database", async () => {
  const {service,calls} = setup();
  for (const data of [
    {action:"LIST",userId:"someone"},
    {action:"ADD",playlistId,recordingId:"demo-1"},
    {action:"MOVE",playlistId,recordingId,position:0},
    {action:"MOVE",playlistId,recordingId,position:"2"},
    {action:"CREATE",name:"\u0000bad"},
  ]) await assert.rejects(service.execute(bearer,data),code(400));
  await assert.rejects(service.execute(undefined,{action:"LIST"}),code(401));
  assert.throws(()=>new ListenerPlaylistsController(service).execute(bearer,"http://localhost:3001",{action:"LIST"}),code(403));
  assert.equal(calls.length,0);
});

test("maps owner isolation and quota errors, and refuses malformed or wrong-ID success", async () => {
  const {service}=setup([{state:"NOT_FOUND"}],[{state:"LIMIT"}],[{state:"OK",payload:{id:recordingId}}],new Error("SQL detail"));
  await assert.rejects(service.execute(bearer,{action:"GET",playlistId}),code(404));
  await assert.rejects(service.execute(bearer,{action:"CREATE",name:"QA"}),code(409));
  await assert.rejects(service.execute(bearer,{action:"DELETE",playlistId}),code(503));
  await assert.rejects(service.execute(bearer,{action:"LIST"}),code(503));
});
