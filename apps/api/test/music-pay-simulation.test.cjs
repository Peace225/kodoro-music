require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {MusicPaySimulationService}=require("../dist/modules/auth/services/music-pay-simulation.service");
const {MusicPaySimulationController}=require("../dist/modules/auth/music-pay-simulation.controller");
const {parsePayRequest,parsePaySnapshot}=require("../dist/modules/auth/services/music-pay-simulation-contract");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token;
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const totals={purchases:"4",gross:"6500",commission:"1300",net:"5200"};
const snap={simulation:true,paymentEnabled:false,payoutEnabled:false,threshold:5000,illustrativeCommissionPercent:20,xaf:{...totals,items:[{title:"Album QA",releaseType:"ALBUM",purchases:"3",gross:"6000",commission:"1200",net:"4800"},{title:"Single QA",releaseType:"SINGLE",purchases:"1",gross:"500",commission:"100",net:"400"}]},xof:{enabled:false,purchases:"0",gross:"0",commission:"0",net:"0"},quote:null};
const status=n=>e=>e?.getStatus?.()===n;
function setup(row){let calls=[];return{calls,api:new MusicPaySimulationService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})},{isConfigured:()=>true})};}
test("uses session hash and returns only aggregate simulated history",async()=>{
 const data={...snap,xaf:{...snap.xaf,items:snap.xaf.items.map(x=>({...x,buyerId:"private",phone:"private"}))}};
 const x=setup({state:"OK",payload:data});assert.deepEqual(await x.api.execute(auth,{action:"READ"}),snap);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify({action:"READ"})]);
 await assert.rejects(x.api.execute(undefined,{action:"READ"}),status(401));
 assert.throws(()=>new MusicPaySimulationController(x.api).execute("http://localhost:3001",auth,{action:"READ"}),status(403));
});
test("quote threshold, currency isolation and no debit",async()=>{
 for(const [currency,amount,reason] of [["XAF",4999,"BELOW_MINIMUM"],["XAF",5000,"ELIGIBLE_SIMULATION"],["XAF",5201,"INSUFFICIENT_SIMULATION"],["XOF",5000,"CURRENCY_NOT_AVAILABLE"]]){
  const input={action:"QUOTE",currency,amount};
  const quote={currency,amount,threshold:5000,eligible:reason==="ELIGIBLE_SIMULATION",reason,simulatedDebit:0,realDebit:0,providerFee:null,transferEnabled:false};
  assert.ok(parsePaySnapshot(input,{...snap,quote}));
  assert.equal(parsePaySnapshot(input,{...snap,quote:{...quote,realDebit:1}}),null);
  assert.equal(parsePaySnapshot(input,{...snap,quote:{...quote,eligible:!quote.eligible}}),null);
 }
});
test("no mutation, no identity injection, no real payout or invalid arithmetic",async()=>{
 for(const body of [{action:"WITHDRAW",amount:5000},{action:"READ",userId:"foreign"},{action:"QUOTE",currency:"XAF",amount:1.5},{action:"QUOTE",currency:"EUR",amount:5000}])assert.equal(parsePayRequest(body),null);
 assert.equal(parsePaySnapshot({action:"READ"},{...snap,payoutEnabled:true}),null);
 assert.equal(parsePaySnapshot({action:"READ"},{...snap,xaf:{...snap.xaf,net:"5000"}}),null);
 assert.equal(parsePaySnapshot({action:"READ"},{...snap,xof:{...snap.xof,net:"5000"}}),null);
 await assert.rejects(setup({state:"FORBIDDEN"}).api.execute(auth,{action:"READ"}),status(403));
});
