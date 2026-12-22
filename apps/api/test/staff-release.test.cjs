require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {StaffReleaseService}=require("../dist/modules/auth/services/staff-release.service");
const {StaffArtistPreviewService}=require("../dist/modules/auth/services/staff-artist-preview.service");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token,id="00000000-0000-4000-8000-000000000001",rev="a".repeat(64);
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row,Service=StaffReleaseService){let calls=[];return {calls,api:new Service({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})})}}
const status=n=>e=>e?.getStatus?.()===n;
test("staff release review binds exact revision and requires listening/rights",async()=>{
 const input={action:"DECIDE",submissionId:id,revision:rev,decision:"APPROVED_METADATA",note:null,listened:true,rightsVerified:true};
 const report={action:"DECIDE",submissionId:id,done:true,publicationEnabled:false};
 const x=setup({state:"OK",payload:report});
 assert.deepEqual(await x.api.execute(auth,input),report);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify(input)]);
 await assert.rejects(x.api.execute(auth,{...input,listened:false}),status(400));
 await assert.rejects(x.api.execute(auth,{...input,rightsVerified:false}),status(400));
 await assert.rejects(x.api.execute(auth,{action:"PUBLISH",submissionId:id}),status(400));
});
test("private artist playback is scoped to submission and draft, with valid range",async()=>{
 const data=Buffer.alloc(4),x=setup({state:"OK",format:"WAV",total:256,start_at:0,end_at:3,content:data},StaffArtistPreviewService);
 const result=await x.api.read(auth,{submissionId:id,draftId:id},"bytes=0-3",false);
 assert.equal(result.kind,"audio");assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),id,id,"SLICE",0,3]);
 await assert.rejects(x.api.read(auth,{draftId:id},"bytes=0-3",false),status(400));
 await assert.rejects(setup({state:"FORBIDDEN"},StaffArtistPreviewService).api.read(auth,{submissionId:id,draftId:id},undefined,false),status(403));
});
