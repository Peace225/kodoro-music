require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {MusicAcademyService}=require("../dist/modules/auth/services/music-academy.service");
const {MusicAcademyController}=require("../dist/modules/auth/music-academy.controller");
const C=require("../dist/modules/auth/services/music-academy-contract");
const token=Buffer.alloc(32,3).toString("base64url"),auth="Bearer "+token,id="00000000-0000-4000-8000-000000000001",version="00000000-0000-4000-8000-000000000002";
const old={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH,KODORO_LOCAL_STAFF:process.env.KODORO_LOCAL_STAFF};
test.before(()=>Object.assign(process.env,{NODE_ENV:"development",KODORO_LOCAL_EXPRESS_AUTH:"1",KODORO_LOCAL_STAFF:"1"}));
test.after(()=>{for(const[k,v]of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const status=n=>e=>e?.getStatus?.()===n;
function setup(row){let calls=[];return {calls,api:new MusicAcademyService({getClient:()=>({$queryRaw:async(strings,...params)=>{calls.push(params);return[row]}})},{isConfigured:()=>true})};}
const meta={title:"Enregistrement QA",summary:"Cours original de test",category:"PRODUCTION",level:"BEGINNER"};
const content=[{title:"Leçon 1",content:"Texte original de formation, exercice de test."},{title:"Leçon 2",content:"Deuxième exercice de test."}];
const flags={paymentEnabled:false,certificationEnabled:false};
const publicCourse={...meta,id,lessonCount:2};
const learned={...publicCourse,status:"PUBLISHED",completedCount:1};
test("public catalog strips content, private identity and claims of payment or certification",async()=>{
 const x=setup({state:"OK",payload:{courses:[{...publicCourse,lessons:content,createdBy:"private"}],free:true,...flags}});
 assert.deepEqual(await x.api.publicList({action:"CATALOG"}),{courses:[publicCourse],free:true,...flags});
 assert.equal(C.parsePublicSnapshot({courses:[publicCourse],free:true,paymentEnabled:false,certificationEnabled:true}),null);
 assert.throws(()=>new MusicAcademyController(x.api).publicList("http://127.0.0.1:3001",{}),status(403));
});
test("learner isolation, ordered completion and exact session hash",async()=>{
 const x=setup({state:"OK",payload:{courses:[learned],detail:{...learned,lessons:content},free:true,...flags}});
 const a={action:"COMPLETE",courseId:id,lessonNumber:1,confirm:true};
 assert.ok(await x.api.learner(auth,a));
 assert.deepEqual(x.calls[0],[createHash("sha256").update(token).digest("hex"),JSON.stringify(a)]);
 assert.equal(C.parseLearnerSnapshot({...a,lessonNumber:2},{courses:[learned],detail:{...learned,lessons:content},free:true,...flags}),null);
 await assert.rejects(x.api.learner(undefined,a),status(401));
 await assert.rejects(x.api.learner(auth,{...a,userId:"foreign"}),status(400));
 await assert.rejects(setup({state:"FORBIDDEN"}).api.learner(auth,a),status(403));
 await assert.rejects(setup({state:"CONFLICT"}).api.learner(auth,a),status(409));
});
test("staff drafts and publication are versioned with explicit consent",async()=>{
 const course={...meta,id,version,status:"DRAFT",lessons:content,enrolled:"0",completed:"0"};
 const x=setup({state:"OK",payload:{courses:[course],changedId:id,...flags}});
 const req={action:"CREATE",...meta,lessons:content};
 assert.ok(await x.api.staff(auth,req));
 assert.equal(C.parseStaffRequest({action:"PUBLISH",courseId:id,version,confirm:true,rightsAttested:false}),null);
 assert.equal(C.parseStaffRequest({...req,lessons:[{title:"Bad",content:"tiny"}]}),null);
 assert.equal(C.parseStaffSnapshot({action:"LIST"},{courses:[{...course,enrolled:"0",completed:"1"}],changedId:null,...flags}),null);
 await assert.rejects(setup({state:"FORBIDDEN"}).api.staff(auth,{action:"LIST"}),status(403));
});
