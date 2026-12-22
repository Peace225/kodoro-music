require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,createHash}=require("node:crypto");
const {ListenerPurchasesService}=require("../dist/modules/auth/services/listener-purchases.service");
const {ListenerPurchasesController}=require("../dist/modules/auth/listener-purchases.controller");
const token=randomBytes(32).toString("base64url"),auth="Bearer "+token;
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const item={id,title:"Sortie de vérification",releaseType:"EP",acquiredAt:"2026-12-22T00:00:00.000Z",simulation:false,simulatedAmount:null};
const page={items:[item],nextCursor:null,playbackEnabled:false};
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});

function setup(row,configured=true){
  const calls=[];
  const service=new ListenerPurchasesService({getClient:()=>({$queryRaw:async(strings,...params)=>{
    calls.push({strings,params});return [row];
  }})},{isConfigured:()=>configured});
  return {service,calls};
}
const status=n=>e=>e?.getStatus?.()===n;

test("binds the authenticated hash and returns only non-exportable metadata",async()=>{
  const x=setup({state:"OK",payload:{...page,items:[{...item,owner:id,audioUrl:"hidden"}],paymentRef:"hidden"}});
  assert.deepEqual(await x.service.list(auth,{before:null}),page);
  assert.deepEqual(x.calls[0].params,[createHash("sha256").update(token).digest("hex"),null]);
  assert.match(x.calls[0].strings.join("?"),/kodoro_auth\.listener_purchases/);
});
test("refuses a missing session, foreign user claims and mutation payloads",async()=>{
  const x=setup({state:"OK",payload:page});
  await assert.rejects(x.service.list(undefined,{before:null}),status(401));
  for(const body of [{},{before:null,userId:id},{before:"not-a-uuid"},{before:null,action:"BUY"}])
    await assert.rejects(x.service.list(auth,body),status(400));
  assert.throws(()=>new ListenerPurchasesController(x.service).list(auth,"http://127.0.0.1:3001",{before:null}),status(403));
  assert.equal(x.calls.length,0);
});
test("rejects malformed or enabled playback responses and disabled local authentication",async()=>{
  const x=setup({state:"OK",payload:{...page,playbackEnabled:true}});
  await assert.rejects(x.service.list(auth,{before:null}),status(503));
  await assert.rejects(setup({state:"OK",payload:page},false).service.list(auth,{before:null}),status(503));
  await assert.rejects(setup({state:"OK",payload:page}).service.list(auth,{before:id}),status(503));
  await assert.rejects(setup({state:"INVALID",payload:null}).service.list(auth,{before:id}),status(400));
});
