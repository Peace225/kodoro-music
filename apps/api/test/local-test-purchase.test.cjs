require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {LocalTestPurchaseService}=require("../dist/modules/auth/services/local-test-purchase.service");
const {LocalOfferService}=require("../dist/modules/auth/services/local-offer.service");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token,id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row,Service=LocalTestPurchaseService){let calls=[];return {calls,api:new Service({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})},{isConfigured:()=>true})}}
const status=n=>e=>e?.getStatus?.()===n;
test("simulated purchase binds listener session, price and explicit confirmation; zero actually charged",async()=>{
 const input={action:"ACQUIRE",releaseId:id,expectedAmount:500,confirm:"ACHAT-SIMULE"};
 const report={releaseId:id,available:true,amount:500,acquired:true,purchaseId:id,currency:"XAF",chargedAmount:0,simulation:true};
 const x=setup({state:"OK",payload:report});assert.deepEqual(await x.api.execute(auth,input),report);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify(input)]);
 await assert.rejects(x.api.execute(auth,{...input,confirm:"PAY"}),status(400));
 await assert.rejects(x.api.execute(auth,{...input,userId:id}),status(400));
 await assert.rejects(setup({state:"OK",payload:{...report,chargedAmount:500}}).api.execute(auth,input),status(503));
});
test("staff offer needs rights attestation and a super-admin decision",async()=>{
 const action={action:"ENABLE",publicationId:id,rightsAttested:true};
 const x=setup({state:"FORBIDDEN",payload:null},LocalOfferService);
 await assert.rejects(x.api.execute(auth,{...action,rightsAttested:false}),status(400));
 await assert.rejects(x.api.execute(auth,action),status(403));
});

test("public offer exposes only the approved nominal price and never a buyer or product",async()=>{
 const report={releaseId:id,available:true,amount:500,currency:"XAF",chargedAmount:0,simulation:true};
 const x=setup({payload:report});
 assert.deepEqual(await x.api.publicOffer({releaseId:id}),report);
 assert.deepEqual(x.calls[0],[id]);
 await assert.rejects(x.api.publicOffer({releaseId:id,action:"ACQUIRE"}),status(400));
 await assert.rejects(x.api.publicOffer({releaseId:[id,id]}),status(400));
 await assert.rejects(setup({payload:{...report,productId:id}}).api.publicOffer({releaseId:id}),status(503));
 await assert.rejects(setup({payload:{...report,chargedAmount:500}}).api.publicOffer({releaseId:id}),status(503));
 await assert.rejects(x.api.execute(undefined,{action:"ACQUIRE",releaseId:id,expectedAmount:500,confirm:"ACHAT-SIMULE"}),status(401));
 const disabled=process.env.KODORO_LOCAL_EXPRESS_AUTH;delete process.env.KODORO_LOCAL_EXPRESS_AUTH;
 try{await assert.rejects(x.api.publicOffer({releaseId:id}),status(503));}finally{if(disabled!==undefined)process.env.KODORO_LOCAL_EXPRESS_AUTH=disabled;}
});
