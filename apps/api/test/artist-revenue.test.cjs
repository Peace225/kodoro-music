require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,createHash}=require("node:crypto");
const {ArtistRevenueService}=require("../dist/modules/auth/services/artist-revenue.service");
const {ArtistRevenueController}=require("../dist/modules/auth/artist-revenue.controller");
const token=randomBytes(32).toString("base64url"),auth="Bearer "+token;
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const row={id,title:"Sortie privée",releaseType:"EP",gross:1000,fee:20,tax:0,commission:196,artistNet:784,status:"AVAILABLE",confirmedAt:"2026-12-22T10:00:00.000Z"};
const report={currency:"XAF",pending:"0",available:"784",reversed:"0",threshold:5000,thresholdReached:false,payoutEnabled:false,items:[row],nextCursor:null};
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row){const calls=[];return{calls,service:new ArtistRevenueService({getClient:()=>({$queryRaw:async(_,...params)=>{calls.push(params);return [row]}})},{isConfigured:()=>true})};}
const status=n=>e=>e?.getStatus?.()===n;
test("exposes only the approved private revenue metadata, never a buyer or payment reference",async()=>{
 const x=setup({state:"OK",payload:{...report,items:[{...row,buyerId:id,providerRef:"hidden"}]}});
 assert.deepEqual(await x.service.execute(auth,{before:null}),report);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),null]);
});
test("no mutations, no supplied identity, no direct browser calls",async()=>{
 const x=setup({state:"OK",payload:report});
 for(const input of [{before:null,userId:id},{action:"CREDIT",amount:5000},{action:"PAYOUT",amount:5000},{before:"wrong"}])
  await assert.rejects(x.service.execute(auth,input),status(400));
 assert.throws(()=>new ArtistRevenueController(x.service).execute(auth,"http://localhost:3001",{before:null}),status(403));
 assert.equal(x.calls.length,0);
 await assert.rejects(setup({state:"FORBIDDEN"}).service.execute(auth,{before:null}),status(403));
});
test("rejects false balance claims and incorrect commission arithmetic",async()=>{
 for(const payload of [{...report,payoutEnabled:true},{...report,thresholdReached:true},{...report,available:784},{...report,available:"0"},
  {...report,items:[{...row,commission:200}]},{...report,items:[{...row,artistNet:785}]}])
  await assert.rejects(setup({state:"OK",payload}).service.execute(auth,{before:null}),status(503));
});
