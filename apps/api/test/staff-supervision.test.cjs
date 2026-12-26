require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {StaffSupervisionService}=require("../dist/modules/auth/services/staff-supervision.service");
const {StaffSupervisionController}=require("../dist/modules/auth/staff-supervision.controller");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token;
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const zeros=keys=>Object.fromEntries(keys.split(" ").map(k=>[k,"0"]));
const app=zeros("pending approved rejected");
const summary={accounts:zeros("active suspended disabled staffEnabled"),applications:{artists:app,professionals:app,organizations:app},studio:zeros("drafts audio pendingAnalysis passed failed correction manual releasePlans reviewPending reviewApproved reviewCorrection"),official:zeros("tracks audio pendingAnalysis passed failed correction manual editorialPending"),catalog:zeros("active visible withdrawn promotionPending"),professional:zeros("total services projects collaborations opportunities archived"),organization:zeros("total services team roster catalog events partnerships archived"),finance:{state:"OK",...zeros("offers simulations activeRights charged")},audit:[],checkedAt:"2026-12-26T13:00:00Z",paymentEnabled:false,payoutEnabled:false};
function setup(row){let calls=[];return {calls,api:new StaffSupervisionService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row];}})})};}
const status=n=>e=>e?.getStatus?.()===n;
test("supervision passes only staff session hash and returns sanitized real counts",async()=>{
 const x=setup({state:"OK",payload:{...summary,secret:"private"}});
 assert.deepEqual(await x.api.execute(auth,{action:"READ"}),summary);assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex")]);
 assert.throws(()=>new StaffSupervisionController(x.api).execute("http://localhost:3001",auth,{action:"READ"}),status(403));
 await assert.rejects(x.api.execute(auth,{action:"READ",staffId:"other"}),status(400));
});
test("role denial, absent session, mutation and invalid totals fail closed",async()=>{
 await assert.rejects(setup({state:"FORBIDDEN"}).api.execute(auth,{action:"READ"}),status(403));
 await assert.rejects(setup({state:"OK",payload:summary}).api.execute(undefined,{action:"READ"}),status(401));
 await assert.rejects(setup({state:"OK",payload:summary}).api.execute(auth,{action:"APPROVE"}),status(400));
 await assert.rejects(setup({state:"OK",payload:{...summary,finance:{...summary.finance,charged:"500"}}}).api.execute(auth,{action:"READ"}),status(503));
});
