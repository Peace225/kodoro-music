import test from "node:test";
import assert from "node:assert/strict";
import {localBase,parseReleasePage,parseDetail,releaseURL,previewURL,previewAvailable,loadCatalog} from "../src/catalog";
const base=localBase(true)!;
const id="11111111-1111-4111-8111-111111111111",recording="22222222-2222-4222-8222-222222222222";
const release={id,slug:"local-demo",title:"Titre QA",type:"SINGLE",description:null,track_count:1};
const pagination={page:1,limit:20,hasMore:false};
const page=(items:unknown[])=>({items,pagination});
const detail={release,artists:page([{artist_id:recording,slug:"artiste-qa",stage_name:"Artiste QA"}]),tracks:page([{release_id:id,recording_id:recording,title:"Piste QA"}])};
test("release builds cannot access local simulator",()=>assert.equal(localBase(false),null));
test("country, type and query are encoded independently",()=>{assert.equal(releaseURL(base,"CI","EP","afro pop"),base+"/releases?page=1&limit=20&country=CI&type=EP&q=afro+pop");assert.throws(()=>releaseURL("https://example.com","CF","",""));});
test("only usable, unique releases, bound detail and tracks are admitted",()=>{
 const [r]=parseReleasePage(page([release]));assert.equal(parseDetail(detail,r).tracks[0].id,recording);
 assert.throws(()=>parseReleasePage(page([release,release])));
 assert.throws(()=>parseReleasePage(page([{...release,slug:"../admin"}])));
 assert.throws(()=>parseDetail({...detail,tracks:page([{release_id:recording,recording_id:recording,title:"QA"}])},r));
});
test("auth-free read of catalog; removed releases are omitted",async()=>{
 const urls:string[]=[];
 const fake:typeof fetch=async(input,init)=>{urls.push(String(input));assert.equal(init?.credentials,"omit");assert.equal(init?.method,"GET");return urls.length===1?Response.json(page([release])):new Response(null,{status:404});};
 assert.deepEqual(await loadCatalog(base,"","","",new AbortController().signal,fake),[]);
 assert.equal(urls.length,2);
});
test("outage does not create invented releases",async()=>assert.rejects(loadCatalog(base,"","","",new AbortController().signal,async()=>new Response(null,{status:503}))));
test("only validated public bounded mp3 excerpt; never arbitrary or full audio URLs",async()=>{
 const signal=new AbortController().signal;
 const ok:typeof fetch=async(_url,init)=>{assert.equal(init?.method,"HEAD");return new Response(null,{headers:{"content-type":"audio/mpeg","content-length":"150000"}});};
 assert.equal(await previewAvailable(base,recording,signal,ok),previewURL(base,recording));
 assert.equal(await previewAvailable(base,recording,signal,async()=>new Response(null,{status:403})),null);
 assert.equal(await previewAvailable(base,recording,signal,async()=>new Response(null,{headers:{"content-type":"audio/mpeg","content-length":"500001"}})),null);
 assert.throws(()=>previewURL(base,"../../private"));
});
