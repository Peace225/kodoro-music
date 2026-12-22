require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,createHash}=require("node:crypto");
const {LocalStaffService}=require("../dist/modules/auth/services/local-staff.service");
const {LocalStaffController}=require("../dist/modules/auth/local-staff.controller");
const accessKey=randomBytes(32).toString("base64url");
const hash=v=>createHash("sha256").update(v).digest("hex");
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const report={label:"qa-staff",role:"SUPER_ADMIN",staffMembers:[{label:"qa-staff",role:"SUPER_ADMIN",enabled:true}],currency:"XAF",services:[
 {service:"ASSISTED_PUBLICATION",amount:500,days:null,revision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"},{service:"BOOST_7D",amount:1500,days:7,revision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"},{service:"CAMPAIGN_30D",amount:2500,days:30,revision:"cccccccc-cccc-4ccc-8ccc-cccccccccccc"}
],requests:[],drafts:[],priceEditingEnabled:true,audioUploadEnabled:false,publicationEnabled:false};
function setup(row){const calls=[];return{calls,service:new LocalStaffService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push({strings,params});return [row]}})})};}
const status=n=>e=>e?.getStatus?.()===n;
test("generates a fresh opaque session and binds only key hashes to SQL",async()=>{
 const x=setup({state:"OK",payload:{label:"qa-staff",accessHash:"private"}});
 const login=await x.service.login({accessKey});
 assert.equal(login.label,"qa-staff");assert.match(login.sessionToken,/^[A-Za-z0-9_-]{43}$/);
 assert.notEqual(login.sessionToken,accessKey);
 assert.deepEqual(x.calls[0].params,[hash(accessKey),hash(login.sessionToken)]);
});
test("cannot reuse an unrecognized listener session or inject staff role",async()=>{
 const x=setup({state:"UNAUTHORIZED",payload:null});
 await assert.rejects(x.service.dashboard("Bearer "+accessKey),status(401));
 await assert.rejects(x.service.login({accessKey,role:"ADMIN"}),status(400));
 assert.throws(()=>new LocalStaffController(x.service).dashboard("http://localhost:3001","Bearer "+accessKey),status(403));
});
test("dashboard exposes only authorized metadata and blocks enabled capabilities",async()=>{
 const x=setup({state:"OK",payload:{...report,privateHash:"secret"}});
 assert.deepEqual(await x.service.dashboard("Bearer "+accessKey),report);
 for(const key of ["audioUploadEnabled","publicationEnabled"])
  await assert.rejects(setup({state:"OK",payload:{...report,[key]:true}}).service.dashboard("Bearer "+accessKey),status(503));
 const y=setup({done:true});
 assert.deepEqual(await y.service.logout("Bearer "+accessKey),{done:true});
 process.env.KODORO_LOCAL_STAFF="0";
 try{await assert.rejects(x.service.dashboard("Bearer "+accessKey),status(503));}finally{process.env.KODORO_LOCAL_STAFF="1";}
});
test("role management passes only session hash and generated key hash; blocks super-admin and foreign claims",async()=>{
 const x=setup({state:"OK",payload:{label:"audio-test",role:"AUDIO_MANAGER",enabled:true,accessHash:"never"}});
 const result=await x.service.manage("Bearer "+accessKey,{action:"CREATE",label:"audio-test",role:"AUDIO_MANAGER"});
 assert.deepEqual(result.member,{label:"audio-test",role:"AUDIO_MANAGER",enabled:true});
 assert.equal(result.accessKey.length,43);
 assert.deepEqual(x.calls[0].params,[hash(accessKey),"CREATE","audio-test","AUDIO_MANAGER",hash(result.accessKey)]);
 await assert.rejects(x.service.manage("Bearer "+accessKey,{action:"CREATE",label:"other",role:"SUPER_ADMIN"}),status(400));
 await assert.rejects(x.service.manage("Bearer "+accessKey,{action:"DISABLE",label:"kodoro-admin"}),status(400));
 await assert.rejects(x.service.manage("Bearer "+accessKey,{action:"CREATE",label:"other",role:"AUDIO_MANAGER",userId:"forged"}),status(400));
 await assert.rejects(setup({state:"FORBIDDEN",payload:null}).service.manage("Bearer "+accessKey,{action:"DISABLE",label:"other"}),status(403));
});
test("dashboard rejects metadata outside the authenticated role",async()=>{
 const audio={...report,role:"AUDIO_MANAGER",services:[],staffMembers:[],priceEditingEnabled:false};
 assert.deepEqual(await setup({state:"OK",payload:audio}).service.dashboard("Bearer "+accessKey),audio);
 await assert.rejects(setup({state:"OK",payload:{...audio,services:report.services}}).service.dashboard("Bearer "+accessKey),status(503));
 await assert.rejects(setup({state:"OK",payload:{...audio,staffMembers:report.staffMembers}}).service.dashboard("Bearer "+accessKey),status(503));
});
test("tariff update binds the optimistic revision and rejects non-super roles",async()=>{
 const rev="cccccccc-cccc-4ccc-8ccc-cccccccccccc",next="dddddddd-dddd-4ddd-8ddd-dddddddddddd";
 const update={action:"UPDATE_TARIFF",service:"BOOST_7D",amount:1200,expectedRevision:rev};
 const payload={service:"BOOST_7D",amount:1200,days:7,revision:next};
 const x=setup({state:"OK",payload});
 assert.deepEqual(await x.service.updateTariff("Bearer "+accessKey,update),payload);
 assert.deepEqual(x.calls[0].params,[hash(accessKey),"BOOST_7D",1200,rev]);
 await assert.rejects(x.service.updateTariff("Bearer "+accessKey,{...update,amount:0}),status(400));
 await assert.rejects(x.service.updateTariff("Bearer "+accessKey,{...update,amount:1.5}),status(400));
 await assert.rejects(x.service.updateTariff("Bearer "+accessKey,{...update,role:"SUPER_ADMIN"}),status(400));
 await assert.rejects(setup({state:"FORBIDDEN",payload:null}).service.updateTariff("Bearer "+accessKey,update),status(403));
 await assert.rejects(setup({state:"CONFLICT",payload:null}).service.updateTariff("Bearer "+accessKey,update),status(409));
});
