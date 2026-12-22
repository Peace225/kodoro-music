require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {LocalPublicationService}=require("../dist/modules/auth/services/local-publication.service");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token,id="00000000-0000-4000-8000-000000000001",revision="00000000-0000-4000-8000-000000000002",sourceHash="a".repeat(64);
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
function setup(row){let calls=[];return {calls,api:new LocalPublicationService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})})}}
const status=n=>e=>e?.getStatus?.()===n;
test("requires exact source revision and explicit local-only confirmation",async()=>{
 const input={action:"PUBLISH_LOCAL",sourceKind:"OFFICIAL_TRACK",sourceId:id,revision,sourceHash,confirm:"PUBLIER-LOCAL"};
 const response={action:"PUBLISH_LOCAL",publicationId:id,done:true,localOnly:true};
 const x=setup({state:"OK",payload:response});
 assert.deepEqual(await x.api.execute(auth,input),response);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify(input)]);
 await assert.rejects(x.api.execute(auth,{...input,confirm:"PUBLISH"}),status(400));
 await assert.rejects(x.api.execute(auth,{...input,production:true}),status(400));
 await assert.rejects(setup({state:"FORBIDDEN",payload:null}).api.execute(auth,input),status(403));
});
test("rejects unexpected playback or payment activation",async()=>{
 const list={kind:"LIST",items:[],offset:0,hasMore:false,localOnly:true,playbackEnabled:true,paymentEnabled:false};
 await assert.rejects(setup({state:"OK",payload:list}).api.execute(auth,{action:"LIST",query:"",offset:0}),status(503));
});
