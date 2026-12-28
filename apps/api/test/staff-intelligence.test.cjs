require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {StaffIntelligenceService}=require("../dist/modules/auth/services/staff-intelligence.service");
const {StaffIntelligenceController}=require("../dist/modules/auth/staff-intelligence.controller");
const {parseIntelligenceSnapshot}=require("../dist/modules/auth/services/staff-intelligence-contract");
const token=Buffer.alloc(32,4).toString("base64url"),auth="Bearer "+token;
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const summary={mode:"RULES_ONLY",audio:{artistFiles:"2",officialFiles:"1",pending:"1",stale:"1",passed:"1",review:"1",duplicateGroups:"1",duplicateFiles:"2"},fraud:{simulations:"2",chargedRows:"0",invalidAmountRows:"0",offerMismatchRows:"0",receiptLinkedRows:"1",revokedRights:"1"},checkedAt:"2026-12-28T18:15:00Z",audioModelEnabled:false,fraudModelEnabled:false,paymentEnabled:false,payoutEnabled:false,automaticSanctions:false};
function setup(row){const calls=[];return {calls,api:new StaffIntelligenceService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row];}})})};}
const status=n=>e=>e?.getStatus?.()===n;
test("reads authenticated aggregate signals including real anomaly counts, strips private data",async()=>{
 const x=setup({state:"OK",payload:{...summary,audio:{...summary.audio,hash:"not exposed"},identity:"private"}});
 assert.deepEqual(await x.api.execute(auth,{action:"READ"}),summary);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex")]);
 assert.throws(()=>new StaffIntelligenceController(x.api).execute("http://127.0.0.1:3001",auth,{action:"READ"}),status(403));
});
test("no write, impersonation, missing session, invalid aggregate or bypass",async()=>{
 const x=setup({state:"OK",payload:summary});
 await assert.rejects(x.api.execute(auth,{action:"BLOCK"}),status(400));
 await assert.rejects(x.api.execute(auth,{action:"READ",staffId:"fake"}),status(400));
 await assert.rejects(x.api.execute(undefined,{action:"READ"}),status(401));
 await assert.rejects(setup({state:"FORBIDDEN"}).api.execute(auth,{action:"READ"}),status(403));
 await assert.rejects(setup({state:"UNAUTHORIZED"}).api.execute(auth,{action:"READ"}),status(401));
 await assert.rejects(setup({state:"OK",payload:{...summary,automaticSanctions:true}}).api.execute(auth,{action:"READ"}),status(503));
 assert.equal(x.calls.length,0);
});
test("coherent counts, stale bound, no automatic activation, signals not forced to zero",()=>{
 assert.deepEqual(parseIntelligenceSnapshot(summary),summary);
 assert.equal(parseIntelligenceSnapshot({...summary,audio:{...summary.audio,duplicateFiles:"1"}}),null);
 assert.equal(parseIntelligenceSnapshot({...summary,audio:{...summary.audio,stale:"2"}}),null);
 assert.equal(parseIntelligenceSnapshot({...summary,fraud:{...summary.fraud,receiptLinkedRows:"3"}}),null);
 assert.equal(parseIntelligenceSnapshot({...summary,fraudModelEnabled:true}),null);
 assert.equal(parseIntelligenceSnapshot({...summary,paymentEnabled:true}),null);
});
