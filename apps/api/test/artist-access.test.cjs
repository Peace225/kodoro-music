require("reflect-metadata");
const test=require("node:test");
const assert=require("node:assert/strict");
const {randomBytes,createHash}=require("node:crypto");
const {ArtistAccessService}=require("../dist/modules/auth/services/artist-access.service");
const {ArtistAccessController}=require("../dist/modules/auth/artist-access.controller");
const token=randomBytes(32).toString("base64url"), bearer="Bearer "+token;
const hash=createHash("sha256").update(token).digest("hex");
const env={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>{process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";});
test.after(()=>{for(const [k,v] of Object.entries(env)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(result) {
  const calls=[];
  const database={getClient:()=>({$queryRaw:async(parts,...values)=>{calls.push({parts,values});return result;}})};
  return {service:new ArtistAccessService(database,{isConfigured:()=>true}),calls};
}
const code=n=>error=>error?.getStatus?.()===n;
test("submits a private application without granting a role",async()=>{
  const application={stageName:"Artiste QA",countryCode:"CF",status:"PENDING",submittedAt:"2026-12-21T22:00:00Z"};
  const {service,calls}=setup([{state:"OK",payload:{application:{...application,userId:"private"}}}]);
  assert.deepEqual(await service.execute(bearer,{action:"SUBMIT",stageName:" Artiste QA ",countryCode:"cf"}),{application});
  assert.deepEqual(calls[0].values,[hash,"SUBMIT","Artiste QA","CF"]);
  assert.match(calls[0].parts.join("?"),/kodoro_auth\.artist_access_application\(/);
});
test("rejects self-approval, supplied identity and requests outside the adapter",async()=>{
  const {service,calls}=setup([]);
  for(const input of [
    {action:"APPROVE"},{action:"READ",userId:"other"},{action:"SUBMIT",stageName:"Artiste",countryCode:"CF",status:"APPROVED"},
  ]) await assert.rejects(service.execute(bearer,input),code(400));
  await assert.rejects(service.execute(undefined,{action:"READ"}),code(401));
  assert.throws(()=>new ArtistAccessController(service).execute(bearer,"http://127.0.0.1:3001",{action:"READ"}),code(403));
  assert.equal(calls.length,0);
});
