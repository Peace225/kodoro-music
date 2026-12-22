require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,createHash}=require("node:crypto");
const {ArtistPromotionService}=require("../dist/modules/auth/services/artist-promotion.service");
const {ArtistPromotionController}=require("../dist/modules/auth/artist-promotion.controller");
const token=randomBytes(32).toString("base64url"),auth="Bearer "+token;
const releaseId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",requestId="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const request={action:"REQUEST",releaseId,service:"BOOST_7D",tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"};
const report={releaseId,title:"Sortie privée",currency:"XAF",items:[
 {service:"ASSISTED_PUBLICATION",amount:500,currentAmount:500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:null,requestTariffRevision:null,requestId:null,reviewState:"NONE",reviewNote:null},
 {service:"BOOST_7D",amount:1500,currentAmount:1500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:7,requestTariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",requestId,reviewState:"PENDING",reviewNote:null},
 {service:"CAMPAIGN_30D",amount:2500,currentAmount:2500,tariffRevision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",durationDays:30,requestTariffRevision:null,requestId:null,reviewState:"NONE",reviewNote:null}
],sponsorship:"NONE",officialPublication:"NONE",publisherLabel:null,paymentEnabled:false,activationEnabled:false,officialPublishingEnabled:false};
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row){const calls=[];return{calls,service:new ArtistPromotionService({getClient:()=>({$queryRaw:async(_,...params)=>{calls.push(params);return [row]}})},{isConfigured:()=>true})};}
const status=n=>e=>e?.getStatus?.()===n;
test("binds the authenticated private request and strips extra owner data",async()=>{
 const x=setup({state:"OK",payload:{...report,userId:requestId}});
 assert.deepEqual(await x.service.execute(auth,request),report);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify(request)]);
});
test("rejects supplied prices, sponsorship grants and official publication",async()=>{
 const x=setup({state:"OK",payload:report});
 for(const input of [{...request,amount:1},{...request,userId:requestId},{...request,service:"SPONSORED"},{action:"PUBLISH",releaseId},
 {action:"APPROVE",releaseId},{action:"PAY",releaseId}])await assert.rejects(x.service.execute(auth,input),status(400));
 assert.throws(()=>new ArtistPromotionController(x.service).execute(auth,"http://localhost:3001",request),status(403));assert.equal(x.calls.length,0);
 await assert.rejects(setup({state:"FORBIDDEN"}).service.execute(auth,request),status(403));
});
test("rejects wrong tariffs, accidental activation and unconfirmed requests",async()=>{
 for(const payload of [{...report,paymentEnabled:true},{...report,officialPublishingEnabled:true},{...report,activationEnabled:true},
 {...report,items:report.items.map(v=>v.service==="BOOST_7D"?{...v,amount:0}:v)},
 {...report,items:report.items.map(v=>v.service==="BOOST_7D"?{...v,requestId:null,requestTariffRevision:null,reviewState:"NONE"}:v)}])
 await assert.rejects(setup({state:"OK",payload}).service.execute(auth,request),status(503));
});

test("never accepts a fake official label or self-review",async()=>{
 for(const payload of [{...report,officialPublication:"PREPARED",publisherLabel:"Un autre compte"},
  {...report,sponsorship:"ACTIVE"},{...report,items:report.items.map(v=>v.service==="BOOST_7D"?{...v,reviewState:"NONE"}:v)}])
 await assert.rejects(setup({state:"OK",payload}).service.execute(auth,{action:"READ",releaseId}),status(503));
 const x=setup({state:"OK",payload:report});
 await assert.rejects(x.service.execute(auth,{...request,reviewState:"ACCEPTED"}),status(400));
 await assert.rejects(x.service.execute(auth,{action:"SPONSOR",releaseId}),status(400));
});
test("accepted quote stays at the previous price while current tariff changes",async()=>{
 const revised={...report,items:report.items.map(v=>v.service==="BOOST_7D"?{...v,currentAmount:2000,tariffRevision:"dddddddd-dddd-4ddd-8ddd-dddddddddddd"}:v)};
 assert.deepEqual(await setup({state:"OK",payload:revised}).service.execute(auth,{action:"READ",releaseId}),revised);
 await assert.rejects(setup({state:"PRICE_CHANGED",payload:null}).service.execute(auth,request),status(409));
});
