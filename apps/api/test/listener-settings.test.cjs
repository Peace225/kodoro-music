require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomUUID,randomBytes,createHash}=require("node:crypto");
const {ListenerSettingsService}=require("../dist/modules/auth/services/listener-settings.service");
const {OtpCryptoService}=require("../dist/modules/auth/services/otp-crypto.service");
const {DisabledSmsDeliveryService}=require("../dist/modules/auth/services/sms-delivery.service");
const env=["NODE_ENV","KODORO_LOCAL_EXPRESS_AUTH","KODORO_OTP_HMAC_KEY","KODORO_OTP_RATE_HMAC_KEY","KODORO_OTP_HMAC_KEY_VERSION"];
const previous=Object.fromEntries(env.map(k=>[k,process.env[k]]));
test.before(()=>{
  process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";
  process.env.KODORO_OTP_HMAC_KEY=randomBytes(32).toString("hex");
  process.env.KODORO_OTP_RATE_HMAC_KEY=randomBytes(32).toString("hex");
  process.env.KODORO_OTP_HMAC_KEY_VERSION="1";
});
test.after(()=>{for(const[k,v]of Object.entries(previous))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const status=n=>e=>e?.getStatus?.()===n;
const token=randomBytes(32).toString("base64url"),bearer="Bearer "+token,hash=createHash("sha256").update(token).digest("hex"),
  phone="+99900000000001",challengeId=randomUUID(),uid=randomUUID(),key=uid+"/"+randomUUID()+".webp";
function setup(queue,{failDelivery=false,cleanup=true,configured=true}={}){
  const calls=[],deliveries=[],cleanups=[],crypto=new OtpCryptoService();
  const db={getClient:()=>({$queryRaw:async(strings,...values)=>{
    calls.push({sql:strings.join("?"),values});const q=queue.shift();
    if(q?.throw)throw q.throw;if(!q)throw Error("Unexpected query");return q;
  }})};
  const sms={isConfigured:()=>configured,sendDeletionCode:async input=>{
    deliveries.push(input);if(failDelivery)throw Error("Delivery failed");
    return {reference:"qa"};
  }};
  const avatars={purgeDeletedAccount:async(...args)=>{cleanups.push(args);if(cleanup==="throw")throw Error("cleanup");return cleanup;}};
  return {service:new ListenerSettingsService(db,crypto,sms,avatars),crypto,calls,deliveries,cleanups};
}
test("deletion OTP is domain-separated from registration",()=>{
  const crypto=new OtpCryptoService();
  const challenge=crypto.createDeletionChallenge();
  assert.match(challenge.code,/^[0-9]{6}$/);
  assert.match(challenge.codeHash,/^[0-9a-f]{64}$/);
  assert.equal(challenge.codeHash,crypto.hashDeletionCode(challenge.challengeId,challenge.code).codeHash);
  assert.notEqual(challenge.codeHash,crypto.hashCode(challenge.challengeId,challenge.code).codeHash);
});
test("language settings and session revocation use bearer only",async()=>{
  const f=setup([[{updated:true}],[{revoked:2}]]);
  assert.deepEqual(await f.service.language(bearer,{preferredLanguage:"sg"}),{preferredLanguage:"sg"});
  assert.deepEqual(await f.service.revokeOthers(bearer,{}),{revoked:2});
  assert.deepEqual(f.calls[0].values,[hash,"sg"]);
  assert.deepEqual(f.calls[1].values,[hash]);
});
test("settings reject expired session and unsupported language or injected fields",async()=>{
  const f=setup([[{updated:false}],[{revoked:null}]]);
  await assert.rejects(f.service.language(bearer,{preferredLanguage:"xx"}),status(400));
  await assert.rejects(f.service.language(bearer,{preferredLanguage:"en",userId:uid}),status(400));
  await assert.rejects(f.service.revokeOthers(bearer,{userId:uid}),status(400));
  assert.equal(f.calls.length,0);
  await assert.rejects(f.service.language(bearer,{preferredLanguage:"en"}),status(401));
  await assert.rejects(f.service.revokeOthers(bearer,{}),status(401));
});
test("deletion request requires confirmation and derives destination from SQL",async()=>{
  const f=setup([[{result:"PENDING",phone_e164:phone}],[{state:"SENT"}]]);
  await assert.rejects(f.service.requestDeletion(bearer,{confirmed:false},"127.0.0.1"),status(400));
  await assert.rejects(f.service.requestDeletion(bearer,{confirmed:true,phoneE164:phone},"127.0.0.1"),status(400));
  assert.equal(f.calls.length,0);
  const result=await f.service.requestDeletion(bearer,{confirmed:true},"127.0.0.1");
  assert.deepEqual(Object.keys(result).sort(),["challengeId","expiresInSeconds","resendAfterSeconds"]);
  assert.ok(result.expiresInSeconds>0&&result.expiresInSeconds<=300);
  assert.ok(result.resendAfterSeconds>=0&&result.resendAfterSeconds<=60);
  assert.equal(f.deliveries.length,1);
  assert.equal(f.deliveries[0].phoneE164,phone);
  assert.equal(f.calls[0].values[0],hash);
  assert.equal(f.calls[0].values[1],result.challengeId);
  assert.equal(f.calls[0].values[2],f.crypto.hashDeletionCode(result.challengeId,f.deliveries[0].code).codeHash);
  assert.deepEqual(f.calls[1].values,[hash,result.challengeId,true]);
});
test("protected and throttled accounts receive no deletion SMS",async()=>{
  const f=setup([[{result:"PROTECTED",phone_e164:null}],[{result:"THROTTLED",phone_e164:null}]]);
  await assert.rejects(f.service.requestDeletion(bearer,{confirmed:true},"127.0.0.1"),status(409));
  await assert.rejects(f.service.requestDeletion(bearer,{confirmed:true},"127.0.0.1"),status(429));
  assert.equal(f.deliveries.length,0);
});
test("failed SMS delivery is marked as failed and returns no challenge",async()=>{
  const f=setup([[{result:"PENDING",phone_e164:phone}],[{state:"DELIVERY_FAILED"}]],{failDelivery:true});
  await assert.rejects(f.service.requestDeletion(bearer,{confirmed:true},"127.0.0.1"),status(503));
  assert.equal(f.calls[1].values[2],false);
});
test("real phone destination prohibited even if database response is malformed",async()=>{
  const f=setup([[{result:"PENDING",phone_e164:"+2250700000000"}],[{state:"DELIVERY_FAILED"}]]);
  await assert.rejects(f.service.requestDeletion(bearer,{confirmed:true},"127.0.0.1"),status(503));
  assert.equal(f.deliveries.length,0);
  assert.equal(f.calls[1].values[2],false);
});
test("wrong, expired, locked or unauthorized codes do not touch avatar storage",async()=>{
  const f=setup(["INVALID","EXPIRED","LOCKED","UNAUTHORIZED"].map(result=>[{result,deleted_user_id:null,old_avatar_key:null}]));
  const body={confirmed:true,challengeId,code:"123456"};
  for(const expected of [400,400,429,401])await assert.rejects(f.service.confirmDeletion(bearer,body),status(expected));
  assert.equal(f.cleanups.length,0);
  assert.deepEqual(f.calls[0].values,[hash,challengeId,f.crypto.hashDeletionCode(challengeId,"123456").codeHash,1]);
});
test("confirmed SQL deletion cleans only the server-selected user; no key or user id exposed",async()=>{
  const f=setup([[{result:"DELETED",deleted_user_id:uid,old_avatar_key:key}]]);
  const body={confirmed:true,challengeId,code:"123456"};
  await assert.rejects(f.service.confirmDeletion(bearer,{...body,confirmed:false}),status(400));
  await assert.rejects(f.service.confirmDeletion(bearer,{...body,userId:uid}),status(400));
  assert.equal(f.calls.length,0);
  assert.deepEqual(await f.service.confirmDeletion(bearer,body),{deleted:true,avatarCleanupPending:false});
  assert.deepEqual(f.cleanups,[[uid,key]]);
});
test("filesystem errors after deletion report pending cleanup, SQL failures do not purge",async()=>{
  for(const cleanup of [false,"throw"]){
    const f=setup([[{result:"DELETED",deleted_user_id:uid,old_avatar_key:key}]],{cleanup});
    assert.deepEqual(await f.service.confirmDeletion(bearer,{confirmed:true,challengeId,code:"123456"}),
      {deleted:true,avatarCleanupPending:true});
  }
  const f=setup([{throw:new Error("database down")}]);
  await assert.rejects(f.service.confirmDeletion(bearer,{confirmed:true,challengeId,code:"123456"}),status(503));
  assert.equal(f.cleanups.length,0);
});
test("settings disabled outside the explicit development simulator and missing bearer denied",async()=>{
  const f=setup([]);
  await assert.rejects(f.service.language(undefined,{preferredLanguage:"fr"}),status(401));
  const disabled=setup([],{configured:false});
  await assert.rejects(disabled.service.language(bearer,{preferredLanguage:"fr"}),status(503));
  const sms=new DisabledSmsDeliveryService();
  await assert.rejects(sms.sendDeletionCode({phoneE164:phone,code:"123456",expiresInSeconds:300}),status(503));
  const prior=process.env.NODE_ENV;process.env.NODE_ENV="production";
  try{await assert.rejects(f.service.confirmDeletion(bearer,{confirmed:true,challengeId,code:"123456"}),status(503));}
  finally{process.env.NODE_ENV=prior;}
  assert.equal(f.calls.length,0);
});
