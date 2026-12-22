require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,randomUUID,createHash}=require("node:crypto");
const {ArtistPreviewService,parsePreviewRange}=require("../dist/modules/auth/services/artist-preview.service");
const token=randomBytes(32).toString("base64url"),bearer="Bearer "+token,draftId=randomUUID();
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>{process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";});
test.after(()=>{for(const [k,v] of Object.entries(old))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const code=n=>error=>error?.getStatus?.()===n;
const setup=(...rows)=>{const calls=[];const s=new ArtistPreviewService({getClient:()=>({$queryRaw:async(query,...p)=>{calls.push(p);return rows.shift();}})},{isConfigured:()=>true});return{s,calls};};
test("permits one bounded byte range, not multipart or negative syntax",()=>{
  assert.deepEqual(parsePreviewRange("bytes=10-",false),{mode:"SLICE",start:10,end:null});
  assert.deepEqual(parsePreviewRange("bytes=-12",false),{mode:"SUFFIX",start:12,end:null});
  for(const bad of ["bytes=2-4,6-9","bytes=-0","bytes=9999999999-","other=0-20","bytes=-"])assert.equal(parsePreviewRange(bad,false),null);
});
test("gets approved range bytes, with session hash and no supplied owner",async()=>{
  const data=new Uint8Array([1,2,3]), {s,calls}=setup([{state:"OK",format:"WAV",total:512,start_at:2,end_at:4,content:data}]);
  const result=await s.read(bearer,{draftId},"bytes=2-4",false);
  assert.deepEqual(calls[0],[createHash("sha256").update(token).digest("hex"),draftId,"SLICE",2,4]);
  assert.deepEqual(result,{kind:"audio",total:512,start:2,end:4,length:3,partial:true,type:"audio/wav",data});
});
test("rejects unapproved drafts and inconsistent success",async()=>{
  const {s,calls}=setup([{state:"NOT_FOUND"}],[{state:"OK",format:"WAV",total:512,start_at:2,end_at:4,content:new Uint8Array(10)}]);
  await assert.rejects(s.read(undefined,{draftId},undefined,false),code(401));
  await assert.rejects(s.read(bearer,{draftId,userId:draftId},undefined,false),code(400));
  assert.equal(calls.length,0);
  await assert.rejects(s.read(bearer,{draftId},undefined,false),code(404));
  await assert.rejects(s.read(bearer,{draftId},"bytes=2-4",false),code(503));
});
