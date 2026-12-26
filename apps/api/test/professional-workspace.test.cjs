require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {ProfessionalWorkspaceService}=require("../dist/modules/auth/services/professional-workspace.service");
const {ProfessionalWorkspaceController}=require("../dist/modules/auth/professional-workspace.controller");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token,id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row){let calls=[];return {calls,api:new ProfessionalWorkspaceService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push([strings.join("?"),params]);return[row];}})},{isConfigured:()=>true})};}
const status=n=>e=>e?.getStatus?.()===n;
test("listener identity comes only from hash and SQL function",async()=>{
 const x=setup({state:"OK",payload:{application:null}});assert.deepEqual(await x.api.listener(auth,{action:"READ"}),{application:null});
 assert.match(x.calls[0][0],/kodoro_auth.professional_workspace/);assert.deepEqual(x.calls[0][1],[createHash("sha256").update(token).digest("hex"),JSON.stringify({action:"READ"})]);
 await assert.rejects(x.api.listener(auth,{action:"APPROVE",requestId:id}),status(400));await assert.rejects(x.api.listener(auth,{action:"READ",userId:id}),status(400));
 assert.throws(()=>new ProfessionalWorkspaceController(x.api).listener("http://localhost:3001",auth,{action:"READ"}),status(403));
});
test("staff role enforced by database and forged approvals rejected",async()=>{
 const input={action:"APPROVE",requestId:id,reason:"APPLICATION_ACCEPTED"};
 await assert.rejects(setup({state:"FORBIDDEN"}).api.staff(auth,input),status(403));
 await assert.rejects(setup({state:"OK",payload:{action:"APPROVE",requestId:"wrong",done:true}}).api.staff(auth,input),status(503));
 const x=setup({state:"OK",payload:{action:"APPROVE",requestId:id,done:true}});assert.deepEqual(await x.api.staff(auth,input),{action:"APPROVE",requestId:id,done:true});assert.match(x.calls[0][0],/kodoro_staff.professional_workspace/);
 await assert.rejects(x.api.staff(auth,{...input,role:"SUPER_ADMIN"}),status(400));
});
