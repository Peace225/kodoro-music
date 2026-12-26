import test from "node:test";
import assert from "node:assert/strict";
import {confirmDeletion,language,mobileApi,profile,removeAvatar,requestDeletion,revokeOthers,saveProfile,TEST_PHONE,type Session} from "../src/listener";
const base=mobileApi(true,true)!,uid="11111111-1111-4111-8111-111111111111",cid="22222222-2222-4222-8222-222222222222";
const session:Session={userId:uid,username:"listener",accountType:"FAN",expiresAt:new Date(Date.now()+3600000).toISOString(),token:"A".repeat(43)};
const data={userId:uid,username:"listener",displayName:null,countryCode:null,biography:null,phoneE164:TEST_PHONE,preferredLanguage:"fr",isPublic:false,hasAvatar:true};
const sig=new AbortController().signal;
const js=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{"Content-Type":"application/json"}});
const fail:typeof fetch=async()=>{throw Error("unexpected network");};
const auth=(init?:RequestInit)=>assert.equal((init?.headers as Record<string,string>).Authorization,"Bearer "+session.token);
test("profile private, bound to session and local test identity",async()=>{
 const r=await profile(base,session,sig,async(url,init)=>{assert.equal(url,base+"/profile");auth(init);return js({...data,avatarKey:"secret"});});assert.ok(!("avatarKey" in r));
 await assert.rejects(profile(base,session,sig,async()=>js({...data,userId:cid})),{status:502});
 await assert.rejects(profile(base,session,sig,async()=>js({...data,phoneE164:"+22500000000"})),{status:502});
 await assert.rejects(profile(null,session,sig,fail),{status:404});
});
test("profile edits exact four fields and require matching confirmed response",async()=>{
 const input={username:"  Listener.New ",displayName:" Brad ",countryCode:"ci",biography:"  Passion musique  "};
 const clean={username:"listener.new",displayName:"Brad",countryCode:"CI",biography:"Passion musique"};
 const r=await saveProfile(base,session,input,sig,async(url,init)=>{auth(init);assert.equal(init?.method,"PATCH");assert.equal(url,base+"/profile");assert.deepEqual(JSON.parse(String(init?.body)),clean);return js({...data,...clean});});assert.equal(r.countryCode,"CI");
 await assert.rejects(saveProfile(base,session,{...input,userId:uid} as any,sig,fail),{status:400});
 await assert.rejects(saveProfile(base,session,{...input,username:"!"},sig,fail),{status:400});
 await assert.rejects(saveProfile(base,session,input,sig,async()=>js(data)),{status:502});
});
test("language preference limited, verified response and explicit session revocation",async()=>{
 assert.equal((await language(base,session,"sg",sig,async(url,init)=>{auth(init);assert.equal(url,base+"/settings/language");assert.equal(init?.method,"PATCH");return js({preferredLanguage:"sg"});})).preferredLanguage,"sg");
 await assert.rejects(language(base,session,"es" as any,sig,fail),{status:400});
 await assert.rejects(language(base,session,"fr",sig,async()=>js({preferredLanguage:"en"})),{status:502});
 await assert.rejects(revokeOthers(base,session,false,sig,fail),{status:400});
 assert.equal((await revokeOthers(base,session,true,sig,async(url,init)=>{auth(init);assert.equal(url,base+"/settings/sessions/revoke-others");assert.deepEqual(JSON.parse(String(init?.body)),{});return js({revoked:2});})).revoked,2);
});
test("avatar deletion requires explicit consent and own matching profile",async()=>{
 await assert.rejects(removeAvatar(base,session,false,sig,fail),{status:400});
 const p=await removeAvatar(base,session,true,sig,async(url,init)=>{auth(init);assert.equal(url,base+"/profile/avatar");assert.equal(init?.method,"DELETE");return js({...data,hasAvatar:false});});assert.equal(p.hasAvatar,false);
 await assert.rejects(removeAvatar(base,session,true,sig,async()=>js(data)),{status:502});
});
test("account deletion has its own confirmed challenge, exact typed confirmation, and result proof",async()=>{
 await assert.rejects(requestDeletion(base,session,false,sig,fail),{status:400});
 const r=await requestDeletion(base,session,true,sig,async(url,init)=>{auth(init);assert.equal(url,base+"/settings/deletion/request");assert.deepEqual(JSON.parse(String(init?.body)),{confirmed:true});return js({challengeId:cid,expiresInSeconds:240,resendAfterSeconds:50},202);});assert.equal(r.challengeId,cid);
 await assert.rejects(confirmDeletion(base,session,cid,"123456","supprimer",sig,fail),{status:400});
 const done=await confirmDeletion(base,session,cid,"123456","SUPPRIMER",sig,async(url,init)=>{auth(init);assert.equal(url,base+"/settings/deletion/confirm");assert.deepEqual(JSON.parse(String(init?.body)),{confirmed:true,challengeId:cid,code:"123456"});return js({deleted:true,avatarCleanupPending:true});});assert.equal(done.avatarCleanupPending,true);
 await assert.rejects(confirmDeletion(base,session,cid,"123456","SUPPRIMER",sig,async()=>js({},409)),{status:409});
 await assert.rejects(confirmDeletion(base,session,cid,"123456","SUPPRIMER",sig,async()=>js({deleted:true})),{status:502});
});
