require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {Readable}=require("node:stream");
const {randomUUID,randomBytes,createHash}=require("node:crypto");
const {ArtistAudioService}=require("../dist/modules/auth/services/artist-audio.service");
const token=randomBytes(32).toString("base64url"),bearer="Bearer "+token;
const draftId=randomUUID(),data=Buffer.alloc(256,2);
const time="2026-12-21T22:00:00Z";
const env={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>{process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";});
test.after(()=>{for(const [k,v] of Object.entries(env))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const code=n=>error=>error?.getStatus?.()===n;
function request(blob,options={}){
  let end=false;
  const r=Readable.from(blob?[blob]:[]);
  r.on("end",()=>{end=true;});
  Object.defineProperty(r,"complete",{get:()=>end});
  r.headers=blob?{"content-type":"application/octet-stream","content-length":String(blob.length),...options}:options;
  return r;
}
function setup(...answers){
  const calls=[];
  const service=new ArtistAudioService({getClient:()=>({$queryRaw:async(s,...args)=>{calls.push(args);return answers.shift();}})},{isConfigured:()=>true});
  return {service,calls};
}
const ok=(audio)=>[{state:"OK",payload:{draftId,audio}}];
const attach={draftId,action:"ATTACH",rights:"1"};
test("gates the draft before reading bytes; stores with the authenticated hash and explicit rights",async()=>{
  const {service,calls}=setup(ok(null),ok({format:"WAV",sizeBytes:data.length,uploadedAt:time,rightsAttestedAt:time}));
  const result=await service.execute(bearer,attach,request(data));
  assert.equal(result.audio.sizeBytes,data.length);
  assert.deepEqual(calls[0],[createHash("sha256").update(token).digest("hex"),draftId,"READ",null,null]);
  assert.deepEqual(calls[1].slice(1),[draftId,"ATTACH",data,true]);
});
test("unauthorized owners and missing attestation cannot upload",async()=>{
  const {service,calls}=setup([{state:"NOT_FOUND",payload:null}]);
  await assert.rejects(service.execute(undefined,attach,request(data)),code(401));
  await assert.rejects(service.execute(bearer,{draftId,action:"ATTACH"},request(data)),code(400));
  await assert.rejects(service.execute(bearer,attach,request(data)),code(404));
  assert.equal(calls.length,1);
});
test("rejects oversized declarations, unsupported formats and replacement",async()=>{
  const {service}=setup(ok(null),ok(null),[{state:"UNSUPPORTED"}],ok({format:"MP3",sizeBytes:data.length,uploadedAt:time,rightsAttestedAt:time}));
  await assert.rejects(service.execute(bearer,attach,request(data,{"content-length":"25165825"})),code(413));
  await assert.rejects(service.execute(bearer,attach,request(data)),code(415));
  await assert.rejects(service.execute(bearer,attach,request(data)),code(409));
});
