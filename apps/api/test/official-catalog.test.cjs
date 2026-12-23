require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{Readable}=require("node:stream"),{createHash}=require("node:crypto");
const {OfficialCatalogService}=require("../dist/modules/auth/services/official-catalog.service");
const {OfficialCatalogController}=require("../dist/modules/auth/official-catalog.controller");
const token=Buffer.alloc(32,3).toString("base64url"),id="00000000-0000-4000-8000-000000000001",auth="Bearer "+token;
const original={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(original)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const report={publisher:"KÖDÖRÖ MUSIC OFFICIEL",publicationEnabled:false,tracks:[]};
function service(rows){let calls=[];return {calls,api:new OfficialCatalogService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return [rows.shift()]}})})}}
const status=n=>e=>e?.getStatus?.()===n;
test("list passes authenticated hash only and refuses publication or supplied identities",async()=>{
 const x=service([{state:"OK",payload:{...report,privateData:"secret"}}]);
 assert.deepEqual(await x.api.execute(auth,{action:"LIST"}),report);
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify({action:"LIST"}),null]);
 await assert.rejects(x.api.execute(auth,{action:"PUBLISH",trackId:id}),status(400));
 await assert.rejects(x.api.execute(auth,{action:"LIST",staffId:id}),status(400));
 assert.throws(()=>new OfficialCatalogController(x.api).execute("http://localhost:3001",auth,{action:"LIST"}),status(403));
});
test("upload checks staff role before reading bytes and refuses non-private success",async()=>{
 const denied=service([{state:"FORBIDDEN",payload:null}]);
 const req={headers:{"content-type":"application/octet-stream"},iterator(){throw Error("must not read")}};
 await assert.rejects(denied.api.upload(auth,{trackId:id},req),status(403));
 const x=service([{state:"OK",payload:{...report,publicationEnabled:true}}]);
 await assert.rejects(x.api.execute(auth,{action:"LIST"}),status(503));
});
test("upload uses preflight and private bytes, strips content from response",async()=>{
 const track={id,title:"QA Track",artistCredit:"QA Artist",rightsHolder:"QA Rights",authorizationRef:"QA-001",featured:false,status:"DRAFT",submissionVersion:null,review:null,audio:{format:"WAV",sizeBytes:256,quality:null}};
 const x=service([{state:"OK",payload:{uploadAllowed:true,trackId:id}},{state:"OK",payload:{...report,tracks:[{...track,content:"private"}]}}]);
 const audio=Buffer.alloc(256),req=Readable.from([audio]);req.headers={"content-type":"application/octet-stream","content-length":"256"};req.complete=true;
 assert.deepEqual(await x.api.upload(auth,{trackId:id},req),{...report,tracks:[track]});
 assert.equal(JSON.parse(x.calls[0][1]).action,"UPLOAD_CHECK");assert.equal(x.calls[0][2],null);
 assert.equal(JSON.parse(x.calls[1][1]).action,"ATTACH");assert.deepEqual(x.calls[1][2],audio);
});
test("cannot accept a submitted track or technical pass with fake sound measurements",async()=>{
 const quality={verdict:"TECHNICAL_PASSED",analyzedAt:"2026-12-22T00:00:00Z",issues:[],technical:{sampleRate:44100,channels:2,bitDepth:16,bitrate:1411200,durationSeconds:180},acoustic:{integratedLufs:-32,truePeakDbtp:-2,loudnessRangeLu:4,longSilenceSeconds:0}};
 const track={id,title:"QA Track",artistCredit:"QA Artist",rightsHolder:"QA Rights",authorizationRef:"QA-001",featured:false,status:"SUBMITTED",submissionVersion:id,review:null,audio:{format:"WAV",sizeBytes:256,quality}};
 const x=service([{state:"OK",payload:{...report,tracks:[track]}}]);
 await assert.rejects(x.api.execute(auth,{action:"LIST"}),status(503));
 const y=service([{state:"OK",payload:{...report,tracks:[{...track,audio:{...track.audio,quality:null}}]}}]);
 await assert.rejects(y.api.execute(auth,{action:"LIST"}),status(503));
});
test("review requires explicit listening and rights attestation, fixed submission",async()=>{
 const x=service([{state:"CONFLICT",payload:null}]);
 const action={action:"REVIEW",trackId:id,submissionVersion:id,decision:"APPROVED",reason:"RIGHTS_AND_SOUND_VERIFIED",listened:true,rightsVerified:true};
 await assert.rejects(x.api.execute(auth,{...action,listened:false}),status(400));
 await assert.rejects(x.api.execute(auth,{...action,rightsVerified:false}),status(400));
 await assert.rejects(x.api.execute(auth,{...action,reviewerId:id}),status(400));
 assert.equal(x.calls.length,0);
 await assert.rejects(x.api.execute(auth,action),status(409));
});
test("discard contract requires explicit confirmation and absence from resulting catalogue",()=>{
 const {parseOfficialAction,parseOfficialResponse}=require("../dist/modules/auth/services/official-catalog-contract");
 const trackId="00000000-0000-4000-8000-000000000001";
 const action={action:"DISCARD",trackId,confirm:"SUPPRIMER-BROUILLON"};
 assert.deepEqual(parseOfficialAction(action),action);
 assert.equal(parseOfficialAction({...action,confirm:"yes"}),null);
 assert.equal(parseOfficialAction({...action,owner:"other"}),null);
 const empty={publisher:"KÖDÖRÖ MUSIC OFFICIEL",publicationEnabled:false,tracks:[]};
 assert.deepEqual(parseOfficialResponse(action,empty),empty);
 assert.equal(parseOfficialResponse(action,{...empty,tracks:[{id:trackId,title:"Demo",artistCredit:"Artiste",rightsHolder:"Artiste",authorizationRef:"DEMO",status:"DRAFT",featured:false,submissionVersion:null,review:null,audio:null}]}),null);
});
