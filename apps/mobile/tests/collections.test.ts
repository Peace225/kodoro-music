import test from "node:test";
import assert from "node:assert/strict";
import {favoriteList,favoriteStatus,setFavorite,playlist,listeningHistory,mobileApi,type Session} from "../src/listener";
import type {HistoryRequest} from "../src/history-contract";
const base=mobileApi(true,true)!,uid="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222",rid="33333333-3333-4333-8333-333333333333";
const s:Session={userId:uid,username:"listener_qa",accountType:"FAN",expiresAt:new Date(Date.now()+3600000).toISOString(),token:"A".repeat(43)};
const sig=new AbortController().signal;
const js=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{"Content-Type":"application/json"}});
const fail:typeof fetch=async()=>{throw Error("unexpected network");};
function verifyAuth(init?:RequestInit){assert.equal((init?.headers as Record<string,string>).Authorization,"Bearer "+s.token);assert.equal(init?.redirect,"error");}
const now="2026-12-24T10:00:00.000Z";
test("favorite list uses exact bounded query and strips unknown fields",async()=>{
 const item={id:rid,title:"Titre",favoritedAt:now,durationSeconds:30,genreName:null,privateUrl:"not allowed"};
 const r=await favoriteList(base,s,"RECORDING",1,sig,async(url,init)=>{verifyAuth(init);assert.equal(url,base+"/favorites?kind=RECORDING&page=1&limit=30");return js({kind:"RECORDING",items:[item],hasMore:false});});
 assert.equal(r.items.length,1);assert.ok(!("privateUrl" in r.items[0]));
 await assert.rejects(favoriteList(base,s,"RECORDING",0,sig,fail),{status:400});
 await assert.rejects(favoriteList(base,s,"RECORDING",1,sig,async()=>js({kind:"RELEASE",items:[],hasMore:false})),{status:502});
});
test("favorite status and mutations only accept validated matching boolean",async()=>{
 const status=await favoriteStatus(base,s,"RELEASE",id,sig,async(url,init)=>{verifyAuth(init);assert.equal(url,base+"/favorites/status?kind=RELEASE&targetId="+id);return js({isFavorite:false});});assert.equal(status.isFavorite,false);
 const result=await setFavorite(base,s,"RELEASE",id,true,sig,async(url,init)=>{verifyAuth(init);assert.equal(init?.method,"PUT");assert.deepEqual(JSON.parse(String(init?.body)),{kind:"RELEASE",targetId:id,enabled:true});return js({isFavorite:true});});assert.equal(result.isFavorite,true);
 await assert.rejects(setFavorite(base,s,"RECORDING",rid,false,sig,async()=>js({isFavorite:true})),{status:502});
 await assert.rejects(setFavorite(null,s,"RECORDING",rid,true,sig,fail),{status:404});
});
test("playlists are account scoped, exact operations, no arbitrary actor or mismatched ID",async()=>{
 const r=await playlist(base,s,{action:"CREATE",name:"  Road trip  "},sig,async(url,init)=>{assert.equal(url,base+"/playlists");verifyAuth(init);assert.deepEqual(JSON.parse(String(init?.body)),{action:"CREATE",name:"Road trip"});return js({id});});assert.equal(r.id,id);
 const l=await playlist(base,s,{action:"LIST"},sig,async()=>js({items:[{id,name:"Road trip",updatedAt:now,trackCount:1}]}));assert.equal(l.items.length,1);
 await assert.rejects(playlist(base,s,{action:"ADD",playlistId:id,recordingId:rid},sig,async()=>js({id:uid})),{status:502});
 await assert.rejects(playlist(base,s,{action:"MOVE",playlistId:id,recordingId:rid,position:0},sig,fail),{status:400});
 await assert.rejects(playlist(base,s,{action:"LIST",userId:uid} as any,sig,fail),{status:400});
});
test("playlist detail rejects duplicate tracks and never exposes private URLs",async()=>{
 const t={id:rid,title:"Titre",genreName:null,durationSeconds:20,url:"hidden"};
 const r=await playlist(base,s,{action:"GET",playlistId:id},sig,async()=>js({id,name:"Playlist",updatedAt:now,tracks:[t]}));assert.equal(r.tracks.length,1);assert.ok(!("url" in r.tracks[0]));
 await assert.rejects(playlist(base,s,{action:"GET",playlistId:id},sig,async()=>js({id,name:"Playlist",updatedAt:now,tracks:[t,t]})),{status:502});
});
test("history obeys user preference, clearing confirmation and prohibits client listening records",async()=>{
 const disabled=await listeningHistory(base,s,{action:"PREFERENCE",enabled:false},sig,async(url,init)=>{verifyAuth(init);assert.equal(url,base+"/history");assert.deepEqual(JSON.parse(String(init?.body)),{action:"PREFERENCE",enabled:false});return js({enabled:false,revision:null,items:[]});});assert.equal(disabled.enabled,false);
 await assert.rejects(listeningHistory(base,s,{action:"CLEAR"},sig,async()=>js({enabled:true,revision:id,items:[{id:rid,title:"Titre",playedAt:now}]})),{status:502});
 await assert.rejects(listeningHistory(base,s,{action:"RECORD",recordingId:rid,revision:id} as any,sig,fail),{status:400});
 await assert.rejects(listeningHistory(base,s,{action:"READ"},sig,async()=>js({},401)),{status:401});
});
