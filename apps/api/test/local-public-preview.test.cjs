require("reflect-metadata");
const {test}=require("node:test"),assert=require("node:assert/strict");
const {LocalPublicPreviewService}=require("../dist/modules/auth/services/local-public-preview.service");
const {LocalPreviewPermissionService}=require("../dist/modules/auth/services/local-preview-permission.service");
const id="11111111-1111-4111-8111-111111111111";
test("public excerpt reads derivative and rejects supplied identity or invalid ranges",async()=>{
 process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";
 let args;
 const service=new LocalPublicPreviewService({getClient:()=>({$queryRaw:async(...a)=>{args=a;return [{state:"OK",format:"MP3",total:256,start_at:0,end_at:2,content:Buffer.from("ID3")}];}})});
 const result=await service.read({recordingId:id},"bytes=0-2",false);
 assert.equal(result.length,3);assert.equal(args[1],id);assert.equal(args[2],"SLICE");
 await assert.rejects(()=>service.read({recordingId:id,original:true},undefined,false),e=>e.getStatus()===400);
 await assert.rejects(()=>service.read({recordingId:id},"bytes=1-3,8-9",false),e=>e.getStatus()===400);
});
test("staff excerpt permission requires explicit rights",async()=>{
 process.env.NODE_ENV="development";process.env.KODORO_LOCAL_STAFF="1";
 let input;const service=new LocalPreviewPermissionService({getClient:()=>({$queryRaw:async(...a)=>{input=JSON.parse(a[2]);return [{state:"OK",payload:{publicationId:id,enabled:true,totalTracks:1,readyTracks:0}}];}})});
 const auth="Bearer "+Buffer.alloc(32,8).toString("base64url");
 await assert.rejects(()=>service.execute(auth,{action:"ENABLE",publicationId:id,rightsAttested:false,rightsReference:"QA"}),e=>e.getStatus()===400);
 const value=await service.execute(auth,{action:"ENABLE",publicationId:id,rightsAttested:true,rightsReference:"QA permission"});
 assert.equal(value.enabled,true);assert.equal(input.rightsReference,"QA permission");
});
