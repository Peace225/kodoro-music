require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {StaffFinanceService}=require("../dist/modules/auth/services/staff-finance.service");
const {StaffFinanceController}=require("../dist/modules/auth/staff-finance.controller");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token;
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const summary={currency:"XAF",simulation:{offersEnabled:"1",purchases:"2",activeRights:"1",simulatedGross:"1000",charged:"0"},ledger:{sales:"1",reversed:"0",gross:"500",fees:"10",taxes:"0",commission:"98",artistNet:"392",pending:"392",available:"0"},unverifiedBeneficiaries:"1",withdrawalThreshold:5000,paymentEnabled:false,payoutEnabled:false};
const status=n=>e=>e?.getStatus?.()===n;
function setup(row){const calls=[];return{calls,api:new StaffFinanceService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})})}}
test("binds staff session hash and returns only aggregate amounts",async()=>{
 const x=setup({state:"OK",payload:{...summary,simulation:{...summary.simulation,phone:"private"},ledger:{...summary.ledger,buyerId:"private"}}});
 assert.deepEqual(await x.api.execute(auth,{action:"READ"}),summary);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex")]);
 assert.throws(()=>new StaffFinanceController(x.api).execute("http://localhost:3001",auth,{action:"READ"}),status(403));
});
test("rejects missing session, identity injection and every mutation",async()=>{
 const x=setup({state:"FORBIDDEN",payload:null});
 await assert.rejects(x.api.execute(undefined,{action:"READ"}),status(401));
 await assert.rejects(x.api.execute(auth,{action:"READ",role:"SUPER_ADMIN"}),status(400));
 await assert.rejects(x.api.execute(auth,{action:"PAYOUT"}),status(400));
 assert.equal(x.calls.length,0);
 await assert.rejects(x.api.execute(auth,{action:"READ"}),status(403));
});
test("rejects invalid arithmetic, real debit, payout activation and integrity failures",async()=>{
 for(const bad of [{...summary,simulation:{...summary.simulation,charged:"500"}},{...summary,ledger:{...summary.ledger,artistNet:"500"}},{...summary,payoutEnabled:true}]){
  await assert.rejects(setup({state:"OK",payload:bad}).api.execute(auth,{action:"READ"}),status(503));
 }
 await assert.rejects(setup({state:"INTEGRITY",payload:null}).api.execute(auth,{action:"READ"}),status(503));
});
