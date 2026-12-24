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

test("cart checks every quote before writes and commits atomically; stale or owned item rolls back",async()=>{
 const id2="00000000-0000-4000-8000-000000000002",purchase2="00000000-0000-4000-8000-000000000003";
 const cart={items:[{releaseId:id2,expectedAmount:1000},{releaseId:id,expectedAmount:500}],expectedTotal:1500,confirm:"PANIER-SIMULE"};
 function fixture(failSecond=false,owned=false){let calls=[],commits=0,rollbacks=0;
  const tx={$queryRaw:async(strings,...params)=>{
   assert.equal(params[0],createHash("sha256").update(token).digest("hex"));
   const a=JSON.parse(params[1]);calls.push(a);
   const amount=a.releaseId===id?500:1000,acquired=a.action==="ACQUIRE"||(owned&&a.releaseId===id2);
   if(failSecond&&a.action==="ACQUIRE"&&a.releaseId===id2)return [{state:"CONFLICT",payload:null}];
   return [{state:"OK",payload:{releaseId:a.releaseId,available:true,amount,acquired,purchaseId:acquired?(a.releaseId===id?id:purchase2):null,currency:"XAF",chargedAmount:0,simulation:true}}];
  }};
  const api=new LocalTestPurchaseService({getClient:()=>({$transaction:async fn=>{try{const result=await fn(tx);commits++;return result;}catch(e){rollbacks++;throw e;}}})},{isConfigured:()=>true});
  return {api,calls,commits:()=>commits,rollbacks:()=>rollbacks};
 }
 const x=fixture(),result=await x.api.cart(auth,cart);
 assert.equal(result.total,1500);assert.equal(result.chargedAmount,0);
 assert.deepEqual(x.calls.map(a=>[a.action,a.releaseId]),[["READ",id],["READ",id2],["ACQUIRE",id],["ACQUIRE",id2]]);
 assert.equal(x.commits(),1);
 const failed=fixture(true);await assert.rejects(failed.api.cart(auth,cart),status(409));assert.equal(failed.commits(),0);assert.equal(failed.rollbacks(),1);
 const prior=fixture(false,true);await assert.rejects(prior.api.cart(auth,cart),status(409));assert.equal(prior.calls.filter(a=>a.action==="ACQUIRE").length,0);
 await assert.rejects(x.api.cart(undefined,cart),status(401));
 await assert.rejects(x.api.cart(auth,{...cart,expectedTotal:1}),status(400));
 await assert.rejects(x.api.cart(auth,{...cart,items:[cart.items[0],cart.items[0]],expectedTotal:2000}),status(400));
});
