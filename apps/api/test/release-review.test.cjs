require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,randomUUID,createHash}=require("node:crypto");
const {ReleaseReviewService}=require("../dist/modules/auth/services/release-review.service");
const {ReleaseReviewController}=require("../dist/modules/auth/release-review.controller");
const token=randomBytes(32).toString("base64url"),auth="Bearer "+token,releaseId=randomUUID();
const originals={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>{process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";});
test.after(()=>{for(const[k,v]of Object.entries(originals))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const status=n=>e=>e?.getStatus?.()===n;
const setup=(rows)=>{const calls=[];return{calls,service:new ReleaseReviewService({getClient:()=>({$queryRaw:async(_,...args)=>{calls.push(args);return rows;}})},{isConfigured:()=>true})};};
test("uses private session identity rather than supplied user claims",async()=>{
 const snapshot={releaseId,title:"Mon EP",kind:"EP",status:"DRAFT",note:null,tracks:[]};
 const x=setup([{state:"OK",payload:{...snapshot,reviewer:"private"}}]);
 assert.deepEqual(await x.service.execute(auth,{action:"READ",releaseId}),snapshot);
 assert.equal(x.calls[0][0],createHash("sha256").update(token).digest("hex"));
 assert.deepEqual(JSON.parse(x.calls[0][1]),{releaseId,action:"READ"});
});
test("artist cannot approve or publish and an incomplete rights pack is refused",async()=>{
 const x=setup([{state:"INCOMPLETE",payload:null}]);
 for(const body of [{action:"PUBLISH",releaseId},{action:"APPROVE",releaseId},{action:"SUBMIT",releaseId,userId:"other"}])
  await assert.rejects(x.service.execute(auth,body),status(400));
 assert.throws(()=>new ReleaseReviewController(x.service).execute(auth,"http://localhost:3001",{action:"READ",releaseId}),status(403));
 assert.equal(x.calls.length,0);
 await assert.rejects(x.service.execute(auth,{action:"SUBMIT",releaseId}),status(409));
});
