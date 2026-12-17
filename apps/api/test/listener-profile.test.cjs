require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomUUID,randomBytes,createHash}=require("node:crypto");
const {ListenerProfileService}=require("../dist/modules/auth/services/listener-profile.service");
const {DisabledSmsDeliveryService}=require("../dist/modules/auth/services/sms-delivery.service");
const previous={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
const status=n=>e=>e?.getStatus?.()===n;
test.before(()=>{process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";});
test.after(()=>{for(const[k,v]of Object.entries(previous))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const token=randomBytes(32).toString("base64url"),bearer="Bearer "+token,hash=createHash("sha256").update(token).digest("hex");
const uid=randomUUID(),key=uid+"/"+randomUUID()+".webp";
const profile={user_id:uid,username:"fan_test",display_name:null,country_code:null,biography:null,avatar_key:null,
  phone_e164:"+99900000000001",preferred_language:"fr",is_public:false};
function setup(queue,sms={isConfigured:()=>true}){
  const calls=[];
  const avatars={isOwnedKey:(u,k)=>k.startsWith(u+"/"),normalize:async()=>Buffer.from("qa"),
    save:async()=>key,remove:async()=>{},read:async()=>Buffer.from("qa")};
  const db={getClient:()=>({$queryRaw:async(strings,...values)=>{calls.push({sql:strings.join("?"),values});const q=queue.shift();if(q?.throw)throw q.throw;if(!q)throw Error("Unexpected query");return q;}})};
  return {service:new ListenerProfileService(db,sms,avatars),calls};
}
test("profile derives user solely from bearer hash and never exposes avatar storage key",async()=>{
  const f=setup([[{...profile,avatar_key:key}]]);
  const result=await f.service.read(bearer);
  assert.equal(result.userId,uid);
  assert.equal(result.hasAvatar,true);
  assert.equal(Object.hasOwn(result,"avatarKey"),false);
  assert.deepEqual(f.calls[0].values,[hash]);
});
test("profile edit validates fields, normalizes and maps uniqueness",async()=>{
  const f=setup([[{updated:true}],[{...profile,username:"fan_new",display_name:"Nom"}]]);
  const result=await f.service.update(bearer,{username:" FAN_NEW ",displayName:" Nom ",countryCode:null,biography:""});
  assert.equal(result.username,"fan_new");
  assert.deepEqual(f.calls[0].values,[hash,"fan_new","Nom",null,null]);
  const duplicate=setup([{throw:{code:"P2002"}}]);
  await assert.rejects(duplicate.service.update(bearer,{username:"fan_new",displayName:null,countryCode:null,biography:null}),status(409));
});
test("injected user id, roles, email or avatar key rejected",async()=>{
  const f=setup([]);
  for(const patch of [{userId:randomUUID()},{role:"ADMIN"},{email:"qa@example.test"},{avatarKey:key}]){
    await assert.rejects(f.service.update(bearer,{username:"fan_test",displayName:null,countryCode:null,biography:null,...patch}),status(400));
  }
  assert.equal(f.calls.length,0);
});
test("unauthenticated or disabled profile fails closed",async()=>{
  const f=setup([[]]);
  await assert.rejects(f.service.read(undefined),status(401));
  await assert.rejects(f.service.read(bearer),status(401));
  const disabled=setup([],new DisabledSmsDeliveryService());
  await assert.rejects(disabled.service.read(bearer),status(503));
});
test("avatar upload uses authenticated user and generated storage key",async()=>{
  const f=setup([[profile],[{old_avatar_key:null,new_avatar_key:key}],[{...profile,avatar_key:key}]]);
  const result=await f.service.upload(bearer,{buffer:Buffer.from("qa"),size:2,mimetype:"image/png"});
  assert.equal(result.hasAvatar,true);
  assert.deepEqual(f.calls[1].values,[hash,key]);
});
