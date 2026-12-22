require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,randomUUID,createHash}=require("node:crypto");
const {ArtistDraftsService}=require("../dist/modules/auth/services/artist-drafts.service");
const {ArtistDraftsController}=require("../dist/modules/auth/artist-drafts.controller");
const token=randomBytes(32).toString("base64url"),bearer="Bearer "+token,draft=randomUUID();
const state={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>{process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";});
test.after(()=>{for(const [k,v] of Object.entries(state))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const code=n=>error=>error?.getStatus?.()===n;
const setup=rows=>{const calls=[]; const service=new ArtistDraftsService({getClient:()=>({$queryRaw:async(s,...p)=>{calls.push(p);return rows;}})},{isConfigured:()=>true});return{calls,service};};
test("parameters are bound and response contains no ownership details",async()=>{
  const {calls,service}=setup([{state:"OK",payload:{id:draft,owner:"private"}}]);
  assert.deepEqual(await service.execute(bearer,{action:"CREATE",title:" Brouillon QA "}),{id:draft});
  assert.deepEqual(calls[0],[createHash("sha256").update(token).digest("hex"),"CREATE","Brouillon QA",null]);
});
test("cannot review, publish or inject user identity through the studio endpoint",async()=>{
  const {calls,service}=setup([]);
  for(const input of [{action:"APPROVE"},{action:"PUBLISH"},{action:"CREATE",title:"QA",userId:draft}])
    await assert.rejects(service.execute(bearer,input),code(400));
  assert.throws(()=>new ArtistDraftsController(service).execute(bearer,"http://127.0.0.1:3001",{action:"LIST"}),code(403));
  assert.equal(calls.length,0);
});
test("a pending or rejected artist receives 403",async()=>{
  const {service}=setup([{state:"FORBIDDEN",payload:null}]);
  await assert.rejects(service.execute(bearer,{action:"LIST"}),code(403));
});
