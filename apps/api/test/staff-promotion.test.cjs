require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {StaffPromotionService}=require("../dist/modules/auth/services/staff-promotion.service");
const {StaffPromotionController}=require("../dist/modules/auth/staff-promotion.controller");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token,id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row){let calls=[];return {calls,api:new StaffPromotionService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})})}}
const status=n=>e=>e?.getStatus?.()===n,flags={paymentEnabled:false,activationEnabled:false};
test("staff review binds session and note without accepting supplied amounts or activation",async()=>{
 const input={action:"DECIDE",requestId:id,decision:"ACCEPTED",note:null};
 const report={action:"DECIDE",id,done:true,...flags};
 const x=setup({state:"OK",payload:{...report,userId:"private"}});
 assert.deepEqual(await x.api.execute(auth,input),report);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify(input)]);
 await assert.rejects(x.api.execute(auth,{...input,amount:0}),status(400));
 await assert.rejects(x.api.execute(auth,{...input,decision:"DECLINED",note:null}),status(400));
 await assert.rejects(x.api.execute(auth,{action:"ACTIVATE",requestId:id}),status(400));
 assert.throws(()=>new StaffPromotionController(x.api).execute("http://localhost:3001",auth,input),status(403));
});
test("marketing response cannot contain editorial requests or fake payment activation",async()=>{
 const input={action:"LIST_REQUESTS",scope:"MARKETING",query:"",offset:0};
 const row={requestId:id,releaseId:id,service:"ASSISTED_PUBLICATION",amount:500,artist:"QA Artist",title:"QA Title",decision:"PENDING",note:null,requestedAt:"2026-12-22T00:00:00Z",decidedAt:null};
 const report={kind:"LIST_REQUESTS",scope:"MARKETING",items:[row],offset:0,hasMore:false,...flags};
 await assert.rejects(setup({state:"OK",payload:report}).api.execute(auth,input),status(503));
 await assert.rejects(setup({state:"OK",payload:{...report,items:[],activationEnabled:true}}).api.execute(auth,input),status(503));
 await assert.rejects(setup({state:"FORBIDDEN",payload:null}).api.execute(auth,{action:"SPONSOR_PREPARE",releaseId:id,reference:"test ref"}),status(403));
});
