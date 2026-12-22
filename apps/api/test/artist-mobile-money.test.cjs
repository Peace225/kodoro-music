require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,createHash}=require("node:crypto");
const {ArtistMobileMoneyService}=require("../dist/modules/auth/services/artist-mobile-money.service");
const {ArtistMobileMoneyController}=require("../dist/modules/auth/artist-mobile-money.controller");
const token=randomBytes(32).toString("base64url"),auth="Bearer "+token;
const version="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const input={action:"SAVE",provider:"ORANGE_MONEY_RCA",phoneE164:"+23600001234",ownerAttested:true,expectedVersion:null};
const saved={status:"UNVERIFIED",version,provider:"ORANGE_MONEY_RCA",maskedPhone:"+236****1234",currency:"XAF",verificationEnabled:false,payoutEnabled:false};
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row,enabled=true){const calls=[];return{calls,service:new ArtistMobileMoneyService({getClient:()=>({$queryRaw:async(_,...params)=>{
 calls.push(params);return [row]}})},{isConfigured:()=>enabled})};}
const status=n=>e=>e?.getStatus?.()===n;
test("uses session hash and masks the private number",async()=>{
 const x=setup({state:"OK",payload:{...saved,phoneE164:input.phoneE164,userId:version}});
 assert.deepEqual(await x.service.execute(auth,input),saved);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify(input)]);
});
test("rejects foreign actor, false attestation and verification or payout requests",async()=>{
 const x=setup({state:"OK",payload:saved});
 for(const body of [{...input,userId:version},{...input,ownerAttested:false},{...input,phoneE164:"+22512345678"},{...input,phoneE164:"+23612345"},{...input,status:"VERIFIED"},{action:"VERIFY"},{action:"PAYOUT",amount:5000},{action:"REMOVE",expectedVersion:null}])
  await assert.rejects(x.service.execute(auth,body),status(400));
 assert.throws(()=>new ArtistMobileMoneyController(x.service).execute(auth,"http://127.0.0.1:3001",input),status(403));
 assert.equal(x.calls.length,0);
});
test("refuses false verification, missing access, mismatched number or stale request",async()=>{
 await assert.rejects(setup({state:"FORBIDDEN"}).service.execute(auth,{action:"READ"}),status(403));
 await assert.rejects(setup({state:"CONFLICT"}).service.execute(auth,input),status(409));
 for(const payload of [{...saved,status:"VERIFIED"},{...saved,payoutEnabled:true},{...saved,maskedPhone:"+23600001234"},{...saved,maskedPhone:"+236****9999"}])
  await assert.rejects(setup({state:"OK",payload}).service.execute(auth,input),status(503));
 await assert.rejects(setup({state:"OK",payload:saved},false).service.execute(auth,input),status(503));
});
