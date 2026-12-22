require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,randomUUID,createHash}=require("node:crypto");
const {ReleaseCommerceService}=require("../dist/modules/auth/services/release-commerce.service");
const {ReleaseCommerceController}=require("../dist/modules/auth/release-commerce.controller");
const token=randomBytes(32).toString("base64url"),auth="Bearer "+token,releaseId=randomUUID();
const env={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(env)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const status=n=>e=>e?.getStatus?.()===n;
const body={releaseId,title:"EP privé",trackCount:0,mode:"PAID",amount:1000,currency:"XAF",releaseType:"EP",recommendedAmount:1000,priceNeedsConfirmation:false,
 metadataReviewed:false,saleRightsDeclared:false,audioDeposited:false,audioChecked:false,salesEnabled:false};
const setup=(rows)=>{const calls=[];return{calls,service:new ReleaseCommerceService({
 getClient:()=>({$queryRaw:async(_,...params)=>{calls.push(params);return rows;}})},
 {isConfigured:()=>true})};};
test("stores an integer private plan without payment or a user-supplied actor",async()=>{
 const x=setup([{state:"OK",payload:{...body,account:"private"}}]);
 const request={action:"SAVE",releaseId,mode:"PAID",amount:1000};
 assert.deepEqual(await x.service.execute(auth,request),body);
 assert.equal(x.calls[0][0],createHash("sha256").update(token).digest("hex"));
 assert.deepEqual(JSON.parse(x.calls[0][1]),request);
});
test("rejects purchase actions, foreign identity and any malformed sale capability",async()=>{
 const x=setup([{state:"OK",payload:{...body,salesEnabled:true}}]);
 for(const data of [{action:"BUY",releaseId},{action:"READ",releaseId,userId:releaseId},{action:"SAVE",releaseId,mode:"PAID",amount:13.5}])
  await assert.rejects(x.service.execute(auth,data),status(400));
 assert.throws(()=>new ReleaseCommerceController(x.service).execute(auth,"http://localhost:3001",{action:"READ",releaseId}),status(403));
 assert.equal(x.calls.length,0);
 await assert.rejects(x.service.execute(auth,{action:"READ",releaseId}),status(503));
});

const {estimateSale,canRequestPayout}=require("../dist/modules/auth/services/commerce-pricing-policy");
test("integer commission and exact payout threshold",()=>{
 assert.deepEqual(estimateSale("EP",20,0),{currency:"XAF",gross:1000,fee:20,tax:0,net:980,platform:196,artist:784});
 assert.equal(estimateSale("SINGLE",12,1).artist,390);
 assert.equal(estimateSale("ALBUM",0,0).artist,1600);
 assert.equal(estimateSale("SINGLE",501,0),null);
 assert.equal(estimateSale("EP",1.5,0),null);
 assert.equal(estimateSale("EP",900,200),null);
 assert.equal(canRequestPayout(4999,4999),false);
 assert.equal(canRequestPayout(6000,4999),false);
 assert.equal(canRequestPayout(5000,5000),true);
 assert.equal(canRequestPayout(5000,5001),false);
 assert.equal(canRequestPayout(5000,5000.5),false);
});
test("legacy plan is read only, wrong-price save cannot be confirmed",async()=>{
 const x=setup([{state:"OK",payload:{...body,currency:"XOF",amount:1500,priceNeedsConfirmation:true}}]);
 assert.equal((await x.service.execute(auth,{action:"READ",releaseId})).priceNeedsConfirmation,true);
 await assert.rejects(x.service.execute(auth,{action:"SAVE",releaseId,mode:"PAID",amount:1000}),status(503));
 await assert.rejects(x.service.execute(auth,{action:"SAVE",releaseId,mode:"PAID",amount:1500}),status(400));
});
