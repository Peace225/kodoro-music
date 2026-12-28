require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {MusicBusinessMarketplaceService}=require("../dist/modules/auth/services/music-business-marketplace.service");
const {MusicBusinessMarketplaceController}=require("../dist/modules/auth/music-business-marketplace.controller");
const {parsePrivateRequest,parsePublicSnapshot}=require("../dist/modules/auth/services/music-business-marketplace-contract");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token;
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const status=n=>e=>e?.getStatus?.()===n;
function setup(row){let calls=[];return {calls,api:new MusicBusinessMarketplaceService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row];}})},{isConfigured:()=>true})};}
const listing={id:"00000000-0000-4000-8000-000000000001",providerKind:"PROFESSIONAL",displayName:"Studio",countryCode:"CI",title:"Mixage",description:"Service public choisi",priceMode:"FIXED",currency:"XOF",amount:1500,status:"ACTIVE"};
test("public list strips private actor metadata and rejects hidden or wrong currency",async()=>{
 const payload={offers:[{...listing,ownerId:"private",email:"private"}],paymentsEnabled:false};const x=setup({state:"OK",payload});
 assert.deepEqual(await x.api.publicList({action:"PUBLIC",query:"",countryCode:"CI"}),{offers:[listing],paymentsEnabled:false});
 assert.equal(parsePublicSnapshot({...payload,offers:[{...listing,status:"HIDDEN"}]}),null);
 assert.equal(parsePublicSnapshot({...payload,offers:[{...listing,currency:"XAF"}]}),null);
 assert.throws(()=>new MusicBusinessMarketplaceController(x.api).publicList("http://localhost:3001",{}),status(403));
});
test("private routes accept only session hash and require explicit consent",async()=>{
 const p={offers:[],incoming:[],outgoing:[],paymentsEnabled:false};const x=setup({state:"OK",payload:p});
 assert.deepEqual(await x.api.privateAction(auth,{action:"READ"}),p);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify({action:"READ"})]);
 await assert.rejects(x.api.privateAction(undefined,{action:"READ"}),status(401));
 await assert.rejects(x.api.privateAction(auth,{action:"READ",ownerId:"other"}),status(400));
 assert.equal(parsePrivateRequest({action:"REQUEST",offerId:listing.id,requesterName:"QA",message:"Private request",confirm:false}),null);
});
test("invalid permissions and transactions fail closed",async()=>{
 await assert.rejects(setup({state:"FORBIDDEN"}).api.privateAction(auth,{action:"READ"}),status(403));
 await assert.rejects(setup({state:"CONFLICT"}).api.privateAction(auth,{action:"READ"}),status(409));
 await assert.rejects(setup({state:"OK",payload:{offers:[],incoming:[],outgoing:[],paymentsEnabled:true}}).api.privateAction(auth,{action:"READ"}),status(503));
});
