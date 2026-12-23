"use strict";
const {spawn}=require("node:child_process");
const path=require("node:path");

// The local developer startup process, NOT a web request, owns this worker.
// No database URL, OTP, request argument or shell command is passed to it.
function startLocalOfficialQuality(repo, env=process.env, spawnProcess=spawn, log=console) {
  if(env.NODE_ENV!=="development" || env.KODORO_LOCAL_STAFF!=="1")return ()=>{};
  if(env.DOCKER_HOST || env.DOCKER_CONTEXT){
    log.warn("Analyse sonore automatique refusée : contexte Docker imposé.");
    return ()=>{};
  }
  const workerEnv={NODE_ENV:"development",PYTHONUNBUFFERED:"1"};
  for(const key of ["PATH","HOME","TMPDIR","TMP","TEMP","USER","LOGNAME","DOCKER_CONFIG","LANG","LC_ALL"]){
    if(typeof env[key]==="string")workerEnv[key]=env[key];
  }
  const child=spawnProcess("python3",[path.join(repo,"infrastructure/audio-worker/scripts/local_official_quality.py"),"--watch-local"],{
    cwd:repo,env:workerEnv,stdio:["ignore","inherit","inherit"],shell:false,
  });
  let stopped=false,exited=false;
  child.once("error",()=>{exited=true;log.warn("Analyse sonore automatique indisponible : vérifier Python 3.");});
  child.once("exit",()=>{exited=true;if(!stopped)log.warn("Moteur sonore arrêté. Redémarrer le simulateur local si nécessaire.");});
  return ()=>{if(stopped)return;stopped=true;if(!exited)child.kill("SIGTERM");};
}
module.exports={startLocalOfficialQuality};
