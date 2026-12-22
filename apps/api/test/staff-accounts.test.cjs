require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {StaffAccountsService}=require("../dist/modules/auth/services/staff-accounts.service");
const {StaffAccountsController}=require("../dist/modules/auth/staff-accounts.controller");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token,id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row){let calls=[];return {calls,api:new StaffAccountsService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})})}}
const status=n=>e=>e?.getStatus?.()===n;
test("returns only minimal user metadata and binds staff session hash",async()=>{
 const item={userId:id,username:"fan_test",displayName:null,countryCode:null,status:"ACTIVE",createdAt:"2026-12-22T00:00:00Z",suspensionReason:null};
 const clean={kind:"LIST_USERS",offset:0,hasMore:false,items:[item]};
 const x=setup({state:"OK",payload:{...clean,items:[{...item,phone:"private",email:"private",passwordHash:"private"}]}});
 const action={action:"LIST_USERS",query:"",offset:0};
 assert.deepEqual(await x.api.execute(auth,action),clean);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify(action)]);
 assert.throws(()=>new StaffAccountsController(x.api).execute("http://localhost:3001",auth,action),status(403));
});
test("rejects role injection, deletion, and forged mutation results",async()=>{
 const x=setup({state:"FORBIDDEN",payload:null});
 await assert.rejects(x.api.execute(auth,{action:"SUSPEND_USER",userId:id,reason:"SECURITY_CONCERN"}),status(403));
 await assert.rejects(x.api.execute(auth,{action:"DELETE_USER",userId:id,reason:"OTHER_REVIEW"}),status(400));
 await assert.rejects(x.api.execute(auth,{action:"APPROVE_ARTIST",requestId:id,reason:"APPLICATION_ACCEPTED",role:"ADMIN"}),status(400));
 await assert.rejects(setup({state:"OK",payload:{action:"SUSPEND_USER",id:"wrong",done:true}}).api.execute(auth,{action:"SUSPEND_USER",userId:id,reason:"POLICY_VIOLATION"}),status(503));
});
