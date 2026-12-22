require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {OfficialPreviewService,parsePreviewRange}=require("../dist/modules/auth/services/official-preview.service");
const {OfficialPreviewController}=require("../dist/modules/auth/official-preview.controller");
const token=Buffer.alloc(32,5).toString("base64url"),auth="Bearer "+token,id="00000000-0000-4000-8000-000000000001";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row){let calls=[];return {calls,api:new OfficialPreviewService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})})}}
const status=n=>e=>e?.getStatus?.()===n;
test("authenticated staff private range with bound hash and no actor claims",async()=>{
 const data=Buffer.alloc(10),x=setup({state:"OK",format:"WAV",total:256,start_at:10,end_at:19,content:data});
 const response=await x.api.read(auth,{trackId:id},"bytes=10-19",false);
 assert.equal(response.kind,"audio");assert.equal(response.partial,true);assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),id,"SLICE",10,19]);
 assert.equal(parsePreviewRange("bytes=0-10,20-30",false),null);
 await assert.rejects(x.api.read(auth,{trackId:id,userId:id},undefined,false),status(400));
});
test("rejects forbidden role and no quality-approved preview",async()=>{
 await assert.rejects(setup({state:"FORBIDDEN"}).api.read(auth,{trackId:id},undefined,false),status(403));
 await assert.rejects(setup({state:"NOT_FOUND"}).api.read(auth,{trackId:id},undefined,false),status(404));
 await assert.rejects(setup({state:"OK",total:256,format:"WAV",start_at:0,end_at:3,content:Buffer.alloc(1)}).api.read(auth,{trackId:id},"bytes=0-3",false),status(503));
});
