require("reflect-metadata");
const test = require("node:test");
const assert = require("node:assert/strict");
const {randomUUID,randomBytes,createHash} = require("node:crypto");
const {ListenerExpressService} = require("../dist/modules/auth/services/listener-express.service");
const {OtpCryptoService} = require("../dist/modules/auth/services/otp-crypto.service");
const {DisabledSmsDeliveryService} = require("../dist/modules/auth/services/sms-delivery.service");
const env = ["NODE_ENV","KODORO_LOCAL_EXPRESS_AUTH"];
const original = new Map(env.map(k=>[k,process.env[k]]));
test.before(()=>{
  process.env.NODE_ENV="development";
  process.env.KODORO_LOCAL_EXPRESS_AUTH="1";
});
test.after(()=>{
  for(const [k,v] of original) if(v===undefined) delete process.env[k]; else process.env[k]=v;
});
const crypto = new OtpCryptoService();
const status = expected => e=>e?.getStatus?.()===expected;
const input = ()=>({challengeId:randomUUID(),code:"000001",termsDocumentId:randomUUID(),
  privacyDocumentId:randomUUID(),acceptedTerms:true,acceptedPrivacy:true});
const row = ()=>({user_id:randomUUID(),username:"fan_test",expires_at:new Date(Date.now()+86_400_000),created:true});
const hash = token=>createHash("sha256").update(token,"utf8").digest("hex");
function setup(responses, sms={isConfigured:()=>true}) {
  const calls=[],otpCalls=[];
  const grant=crypto.generateGrant();
  const otp={async verify(body){otpCalls.push(body);return {registrationGrant:grant.token,expiresInSeconds:600};}};
  const db={getClient(){return {async $queryRaw(strings,...values){
    calls.push({sql:strings.join("?"),values});
    if(!responses.length) throw new Error("Unexpected query");
    const next=responses.shift();
    if(next?.throw) throw next.throw;
    return next;
  }};}};
  return {service:new ListenerExpressService(db,otp,crypto,sms),calls,otpCalls,grant};
}
test("express uses verified grant and random 256-bit session, sends only hashes to SQL",async()=>{
  const r=row(), fixture=setup([[r]]), body=input();
  const result=await fixture.service.complete(body);
  assert.equal(result.userId,r.user_id);
  assert.equal(result.accountType,"FAN");
  assert.equal(result.created,true);
  assert.equal(Buffer.from(result.sessionToken,"base64url").length,32);
  assert.equal(Object.hasOwn(result,"registrationGrant"),false);
  assert.deepEqual(fixture.otpCalls,[{challengeId:body.challengeId,code:body.code}]);
  assert.match(fixture.calls[0].sql,/complete_listener_express/);
  assert.deepEqual(fixture.calls[0].values,[fixture.grant.hash,hash(result.sessionToken),body.termsDocumentId,body.privacyDocumentId]);
});
test("express rejects injected role, username, phone, password or missing consent before OTP consumption",async()=>{
  const fixture=setup([]);
  for(const patch of [{role:"ADMIN"},{accountType:"ARTIST"},{username:"admin"},{phoneE164:"+9991234"},{password:"ignored"},{acceptedTerms:false},{acceptedPrivacy:false}]){
    await assert.rejects(fixture.service.complete({...input(),...patch}),status(400));
  }
  const body=input();
  await assert.rejects(fixture.service.complete({...body,privacyDocumentId:body.termsDocumentId}),status(400));
  assert.equal(fixture.otpCalls.length,0);
  assert.equal(fixture.calls.length,0);
});
test("default provider or production cannot use express even when flag is present",async()=>{
  const f=setup([],new DisabledSmsDeliveryService());
  await assert.rejects(f.service.complete(input()),status(503));
  assert.equal(f.otpCalls.length,0);
  const previous=process.env.NODE_ENV;
  try {
    process.env.NODE_ENV="production";
    const x=setup([]);
    await assert.rejects(x.service.complete(input()),status(503));
    await assert.rejects(x.service.read(undefined),status(503));
    await assert.rejects(x.service.revoke(undefined),status(503));
  } finally {process.env.NODE_ENV=previous;}
});
test("express requires explicit local feature flag",async()=>{
  delete process.env.KODORO_LOCAL_EXPRESS_AUTH;
  try {const f=setup([]);await assert.rejects(f.service.complete(input()),status(503));}
  finally{process.env.KODORO_LOCAL_EXPRESS_AUTH="1";}
});
test("invalid grant, duplicate and database failure return safe statuses",async()=>{
  for(const [error,code] of [[{code:"P2010",meta:{code:"22023"}},400],[{code:"P2002"},409],[new Error("database detail"),503]]){
    const f=setup([{throw:error}]);
    await assert.rejects(f.service.complete(input()),status(code));
  }
});
test("current session requires canonical bearer and returns only FAN session fields",async()=>{
  const token=randomBytes(32).toString("base64url"),r=row(),f=setup([[r]]);
  for(const value of [undefined,"",token,"Bearer abc","Bearer "+token+" "]) await assert.rejects(f.service.read(value),status(401));
  const result=await f.service.read("Bearer "+token);
  assert.deepEqual(result,{userId:r.user_id,username:r.username,accountType:"FAN",expiresAt:r.expires_at.toISOString()});
  assert.deepEqual(f.calls[0].values,[hash(token)]);
});
test("expired, revoked or unknown session is unauthorized",async()=>{
  const f=setup([[]]);
  await assert.rejects(f.service.read("Bearer "+randomBytes(32).toString("base64url")),status(401));
});
test("logout hashes bearer, accepts already revoked session and has no token response",async()=>{
  const token=randomBytes(32).toString("base64url"),f=setup([[{revoked:true}],[{revoked:false}]]);
  assert.equal(await f.service.revoke("Bearer "+token),undefined);
  assert.equal(await f.service.revoke("Bearer "+token),undefined);
  assert.deepEqual(f.calls.map(c=>c.values),[[hash(token)],[hash(token)]]);
});
test("session database failure fails closed",async()=>{
  const token="Bearer "+randomBytes(32).toString("base64url");
  const f=setup([{throw:new Error("detail")},{throw:new Error("detail")}]);
  await assert.rejects(f.service.read(token),status(503));
  await assert.rejects(f.service.revoke(token),status(503));
});
test("express routes remain disabled in default app",async()=>{
  const {createApp}=require("../dist/app");
  const app=await createApp();
  try{
    await app.listen(0,"127.0.0.1");
    const base="http://127.0.0.1:"+app.getHttpServer().address().port+"/api/v1/auth";
    const response=await fetch(base+"/registration/express",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input())});
    assert.equal(response.status,503);
    assert.equal((await fetch(base+"/session")).status,503);
    assert.equal((await fetch(base+"/session/logout",{method:"POST"})).status,503);
  }finally{await app.close();}
});
