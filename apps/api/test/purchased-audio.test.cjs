require("reflect-metadata");
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {PurchasedAudioService}=require("../dist/modules/auth/services/purchased-audio.service.js");
const id="11111111-1111-4111-8111-111111111111",recordingId="22222222-2222-4222-8222-222222222222",token=Buffer.alloc(32,1).toString("base64url");
test("purchased audio validates listener session, track scope and exact range response",async()=>{
 process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";
 let args;
 const svc=new PurchasedAudioService({getClient:()=>({$queryRaw:async(...a)=>{args=a;return [{state:"OK",format:"WAV",total:256,start_at:0,end_at:3,content:Buffer.from("RIFF")}];}})},{isConfigured:()=>true});
 const result=await svc.read("Bearer "+token,{purchaseId:id,recordingId},"bytes=0-3",false);
 assert.equal(result.partial,true);assert.equal(result.length,4);assert.equal(args[2],id);assert.equal(args[3],recordingId);
 await assert.rejects(()=>svc.read("Bearer "+token,{purchaseId:id,recordingId,ownerId:id},undefined,false),e=>e.getStatus()===400);
 await assert.rejects(()=>svc.read("Bearer "+token,{purchaseId:id,recordingId},"bytes=0-3,5-6",false),e=>e.getStatus()===400);
 await assert.rejects(()=>svc.read(undefined,{purchaseId:id,recordingId},undefined,false),e=>e.getStatus()===401);
});
test("track metadata strips source fields and foreign purchases fail",async()=>{
 process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";
 let row={state:"OK",payload:{purchaseId:id,simulation:true,items:[{recordingId,title:"Titre",trackNumber:1,durationSeconds:10,source:"secret"}]}};
 const svc=new PurchasedAudioService({getClient:()=>({$queryRaw:async()=>[row]})},{isConfigured:()=>true});
 const result=await svc.tracks("Bearer "+token,{purchaseId:id});
 assert.equal(result.items[0].source,undefined);
 row={state:"NOT_FOUND"};await assert.rejects(()=>svc.tracks("Bearer "+token,{purchaseId:id}),e=>e.getStatus()===404);
 await assert.rejects(()=>svc.read("Bearer "+token,{purchaseId:id,recordingId},undefined,false),e=>e.getStatus()===404);
});
