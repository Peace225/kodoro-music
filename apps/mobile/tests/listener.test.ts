import test from "node:test";
import assert from "node:assert/strict";
import {completeOtp,logout,mobileApi,privateSource,purchases,readSession,requestOtp,tracks,TEST_PHONE,TERMS,PRIVACY,type Session} from "../src/listener";
const base=mobileApi(true,true)!;
const u="11111111-1111-4111-8111-111111111111",pid="22222222-2222-4222-8222-222222222222",rid="33333333-3333-4333-8333-333333333333";
const sess:Session={userId:u,username:"listener_qa",accountType:"FAN",expiresAt:new Date(Date.now()+3600000).toISOString(),token:"A".repeat(43)};
const purchase={id:pid,title:"Test musical",releaseType:"SINGLE" as const,acquiredAt:"2026-12-24T10:00:00.000Z",simulation:true,simulatedAmount:500 as const};
const track={recordingId:rid,title:"Titre",trackNumber:1,durationSeconds:60};
const sig=new AbortController().signal;
const js=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"Content-Type":"application/json"}});
const fail:typeof fetch=async()=>{throw Error("Unexpected I/O");};
test("native development only; no non-loopback calls",async()=>{
 assert.equal(mobileApi(false,true),null);assert.equal(mobileApi(true,false),null);
 await assert.rejects(requestOtp(null,true,sig,fail),{status:404});
 await assert.rejects(requestOtp("https://example.invalid",true,sig,fail),{status:404});
 await assert.rejects(requestOtp(base,false,sig,fail),{status:400});
});
test("OTP always uses fixture phone and exact accepted documents",async()=>{
 const challenge=await requestOtp(base,true,sig,async(url,init)=>{
  assert.equal(url,base+"/registration/otp/request");assert.deepEqual(JSON.parse(String(init?.body)),{phoneE164:TEST_PHONE});assert.equal(init?.redirect,"error");
  return js({challengeId:u,expiresInSeconds:240,resendAfterSeconds:30},202);
 });assert.equal(challenge.challengeId,u);
 const s=await completeOtp(base,u,"123456",true,sig,async(url,init)=>{
  assert.equal(url,base+"/registration/express");assert.deepEqual(JSON.parse(String(init?.body)),{challengeId:u,code:"123456",termsDocumentId:TERMS.id,privacyDocumentId:PRIVACY.id,acceptedTerms:true,acceptedPrivacy:true});return js({...sess,sessionToken:sess.token,created:false});
 });assert.equal(s.token,sess.token);
 await assert.rejects(completeOtp(base,u,"bad",true,sig,fail),{status:400});
 await assert.rejects(completeOtp(base,u,"123456",true,sig,async()=>js({...sess,sessionToken:"not-a-token",created:true})),{status:502});
});
test("session checked against same identity, revocation requires 204",async()=>{
 const s=await readSession(base,sess,sig,async(url,init)=>{
  assert.equal(url,base+"/session");assert.equal((init?.headers as Record<string,string>).Authorization,"Bearer "+sess.token);return js(sess);
 });assert.equal(s.userId,u);
 await assert.rejects(readSession(base,sess,sig,async()=>js({...sess,userId:pid})),{status:502});
 await assert.rejects(readSession(base,sess,sig,async()=>js({},401)),{status:401});
 await logout(base,sess,sig,async(url,init)=>{assert.equal(url,base+"/session/logout");assert.equal(init?.method,"POST");return new Response(null,{status:204});});
 await assert.rejects(logout(base,sess,sig,async()=>js({})),{status:502});
});
test("purchases never accept fabricated prices, invalid cursors or enabled global playback",async()=>{
 const p=await purchases(base,sess,null,sig,async(url,init)=>{
  assert.equal(url,base+"/purchases");assert.deepEqual(JSON.parse(String(init?.body)),{before:null});return js({items:[purchase],nextCursor:null,playbackEnabled:false});
 });assert.equal(p.items.length,1);
 await assert.rejects(purchases(base,sess,null,sig,async()=>js({items:[{...purchase,simulatedAmount:99999}],nextCursor:null,playbackEnabled:false})),{status:502});
 await assert.rejects(purchases(base,sess,null,sig,async()=>js({items:[],nextCursor:null,playbackEnabled:true})),{status:502});
 await assert.rejects(purchases(base,sess,pid,sig,async()=>js({items:[purchase],nextCursor:null,playbackEnabled:false})),{status:502});
});
test("tracks require matching purchase identity, simulation only",async()=>{
 const t=await tracks(base,sess,purchase,sig,async(url,init)=>{
  assert.equal(url,base+"/purchased-audio/tracks?purchaseId="+pid);assert.equal((init?.headers as Record<string,string>).Authorization,"Bearer "+sess.token);return js({purchaseId:pid,simulation:true,items:[track]});
 });assert.deepEqual(t,[track]);
 await assert.rejects(tracks(base,sess,{...purchase,simulation:false,simulatedAmount:null},sig,fail),{status:403});
 await assert.rejects(tracks(base,sess,purchase,sig,async()=>js({purchaseId:u,simulation:true,items:[track]})),{status:502});
});
test("private playback: only authenticated bound track after HEAD; never credentials in URL",async()=>{
 const source=await privateSource(base,sess,purchase,track,[track],sig,async(url,init)=>{
  assert.equal(url,base+"/purchased-audio?purchaseId="+pid+"&recordingId="+rid);assert.equal(init?.method,"HEAD");return new Response(null,{status:200,headers:{"Content-Type":"audio/wav","Content-Length":"10000"}});
 });assert.equal(source.headers.Authorization,"Bearer "+sess.token);assert.ok(!source.uri.includes(sess.token));
 await assert.rejects(privateSource(base,sess,purchase,track,[],sig,fail),{status:403});
 await assert.rejects(privateSource(base,sess,purchase,track,[track],sig,async()=>new Response(null,{status:403})),{status:403});
 await assert.rejects(privateSource(base,sess,purchase,track,[track],sig,async()=>new Response(null,{status:200,headers:{"Content-Type":"text/html","Content-Length":"1000"}})),{status:502});
 await assert.rejects(privateSource(base,{...sess,expiresAt:"2020-01-01T00:00:00.000Z"},purchase,track,[track],sig,fail),{status:401});
});
