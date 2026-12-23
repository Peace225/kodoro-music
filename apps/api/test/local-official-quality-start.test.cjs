"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {EventEmitter}=require("node:events");
const {startLocalOfficialQuality}=require("../scripts/local-official-quality.cjs");
const log={warn:()=>{}};
test("starts one fixed local worker without database or OTP secrets; shutdown is idempotent",()=>{
 const child=new EventEmitter(),signals=[];child.kill=s=>signals.push(s);
 const calls=[];
 const stop=startLocalOfficialQuality("/repo",{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",PATH:"/bin",HOME:"/home",DATABASE_URL:"secret",KODORO_OTP_HMAC_KEY:"secret"},(...args)=>{calls.push(args);return child;},log);
 assert.equal(calls.length,1);
 assert.deepEqual(calls[0],[ "python3",["/repo/infrastructure/audio-worker/scripts/local_official_quality.py","--watch-local"],{cwd:"/repo",env:{NODE_ENV:"development",PYTHONUNBUFFERED:"1",PATH:"/bin",HOME:"/home"},stdio:["ignore","inherit","inherit"],shell:false}]);
 stop();stop();assert.deepEqual(signals,["SIGTERM"]);
});
test("never launches for production, missing staff flag or forced Docker endpoint",()=>{
 for(const env of [{NODE_ENV:"production",KODORO_LOCAL_STAFF:"1"},{NODE_ENV:"development"},{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",DOCKER_HOST:"tcp://remote:2375"},{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1",DOCKER_CONTEXT:"remote"}]){
  startLocalOfficialQuality("/repo",env,()=>assert.fail("unsafe spawn"),log)();
 }
});
test("a failed worker does not kill the OTP API",()=>{
 const child=new EventEmitter();child.kill=()=>assert.fail("already exited");
 const stop=startLocalOfficialQuality("/repo",{NODE_ENV:"development",KODORO_LOCAL_STAFF:"1"},()=>child,log);
 child.emit("error",new Error("ENOENT"));stop();
});
