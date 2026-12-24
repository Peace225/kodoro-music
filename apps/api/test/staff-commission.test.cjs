const assert=require("node:assert/strict");
const {test,beforeEach,afterEach}=require("node:test");
const {createHash}=require("node:crypto");
const {StaffCommissionService}=require("../dist/modules/auth/services/staff-commission.service.js");
const {StaffCommissionController}=require("../dist/modules/auth/staff-commission.controller.js");
const token=Buffer.alloc(32,7).toString("base64url"),auth="Bearer "+token;
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
beforeEach(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
afterEach(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const first={version:1,platformPercent:20,artistPercent:80,withdrawalThreshold:5000,recordedAt:"2026-12-24T14:35:00.000Z",recordedBy:"Initialisation"};
const payload={currency:"XAF",mode:"LOCAL_PLANNING",paymentEnabled:false,payoutEnabled:false,history:[first]};
const next={...first,version:2,platformPercent:25,artistPercent:75,withdrawalThreshold:6000,recordedBy:"kodoro-admin"};
const action={action:"SAVE",expectedVersion:1,platformPercent:25,withdrawalThreshold:6000,confirmed:true};
const status=n=>e=>e?.getStatus?.()===n;
function setup(row){const calls=[];return{calls,api:new StaffCommissionService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})})}}
test("read binds authenticated session, never a supplied actor",async()=>{
 const x=setup({state:"OK",payload});assert.deepEqual(await x.api.execute(auth,{action:"READ"}),payload);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),"READ",null,null,null]);
 assert.throws(()=>new StaffCommissionController(x.api).execute("http://localhost:3001",auth,{action:"READ"}),status(403));
});
test("save checks exact confirmed values and version",async()=>{
 const x=setup({state:"OK",payload:{...payload,history:[next,first]}});
 assert.equal((await x.api.execute(auth,action)).history[0].version,2);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),"SAVE",1,25,6000]);
 for(const bad of [{...action,confirmed:false},{...action,platformPercent:100},{...action,withdrawalThreshold:4999},{...action,role:"SUPER_ADMIN"}])await assert.rejects(x.api.execute(auth,bad),status(400));
 await assert.rejects(x.api.execute(undefined,action),status(401));
 assert.equal(x.calls.length,1);
});
test("denial, stale write, mismatched response and live enablement fail closed",async()=>{
 await assert.rejects(setup({state:"FORBIDDEN"}).api.execute(auth,action),status(403));
 await assert.rejects(setup({state:"CONFLICT"}).api.execute(auth,action),status(409));
 await assert.rejects(setup({state:"OK",payload}).api.execute(auth,action),status(503));
 await assert.rejects(setup({state:"OK",payload:{...payload,payoutEnabled:true}}).api.execute(auth,{action:"READ"}),status(503));
});
