require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {ProfessionalBusinessService}=require("../dist/modules/auth/services/professional-business.service");
const {ProfessionalBusinessController}=require("../dist/modules/auth/professional-business.controller");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token;
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row){let calls=[];return {calls,api:new ProfessionalBusinessService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row];}})},{isConfigured:()=>true})};}
const status=n=>e=>e?.getStatus?.()===n,base={countryCode:"CI",entries:[],changedId:null,publicationEnabled:false,paymentsEnabled:false};
test("only session hash and validated request reach DB",async()=>{
 const x=setup({state:"OK",payload:base});assert.deepEqual(await x.api.execute(auth,{action:"READ"}),base);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify({action:"READ"})]);
 await assert.rejects(x.api.execute(auth,{action:"READ",userId:"other"}),status(400));
 assert.throws(()=>new ProfessionalBusinessController(x.api).execute("http://localhost:3001",auth,{action:"READ"}),status(403));
});
test("approved state, conflict and false payment responses are enforced",async()=>{
 await assert.rejects(setup({state:"FORBIDDEN"}).api.execute(auth,{action:"READ"}),status(403));
 await assert.rejects(setup({state:"CONFLICT"}).api.execute(auth,{action:"READ"}),status(409));
 await assert.rejects(setup({state:"OK",payload:{...base,paymentsEnabled:true}}).api.execute(auth,{action:"READ"}),status(503));
});
