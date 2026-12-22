require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,createHash}=require("node:crypto");
const {ArtistAccountService}=require("../dist/modules/auth/services/artist-account.service");
const {ArtistAccountController}=require("../dist/modules/auth/artist-account.controller");
const token=randomBytes(32).toString("base64url"),bearer="Bearer "+token;
const env={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>{process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";});
test.after(()=>{for(const [k,v] of Object.entries(env))if(v===undefined)delete process.env[k];else process.env[k]=v;});
const code=n=>error=>error?.getStatus?.()===n;
const expected={stageName:"Artiste QA",countryCode:"CF",biography:"",drafts:[],releases:[]};
const setup=rows=>{const calls=[]; const service=new ArtistAccountService({getClient:()=>({$queryRaw:async(_,...args)=>{calls.push(args);return rows;}})},{isConfigured:()=>true});return{calls,service};};
test("uses only session hash and sanitized private project metadata",async()=>{
 const {service,calls}=setup([{state:"OK",payload:{...expected,userId:"private"}}]);
 const action={action:"SAVE_RELEASE",title:"Mon single",kind:"SINGLE",trackIds:[]};
 assert.deepEqual(await service.execute(bearer,action),expected);
 assert.equal(calls[0][0],createHash("sha256").update(token).digest("hex"));
 assert.deepEqual(JSON.parse(calls[0][1]),action);
});
test("refuses publication, foreign owner fields and unapproved status",async()=>{
 const {service,calls}=setup([{state:"FORBIDDEN",payload:null}]);
 for(const action of [{action:"PUBLISH"},{action:"READ",userId:"other"}]) await assert.rejects(service.execute(bearer,action),code(400));
 assert.throws(()=>new ArtistAccountController(service).execute(bearer,"http://127.0.0.1:3001",{action:"READ"}),code(403));
 assert.equal(calls.length,0);
 await assert.rejects(service.execute(bearer,{action:"READ"}),code(403));
});
