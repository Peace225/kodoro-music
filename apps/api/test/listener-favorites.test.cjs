require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const {randomBytes,randomUUID,createHash}=require("node:crypto");
const {ListenerFavoritesService}=require("../dist/modules/auth/services/listener-favorites.service");
const {ListenerFavoritesController}=require("../dist/modules/auth/listener-favorites.controller");
const oldEnv={NODE_ENV:process.env.NODE_ENV,KODORO_LOCAL_EXPRESS_AUTH:process.env.KODORO_LOCAL_EXPRESS_AUTH};
test.before(()=>{process.env.NODE_ENV="development";process.env.KODORO_LOCAL_EXPRESS_AUTH="1";});
test.after(()=>{for(const [k,v] of Object.entries(oldEnv)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
const token=randomBytes(32).toString("base64url"),bearer="Bearer "+token,hash=createHash("sha256").update(token).digest("hex");
const id=randomUUID(),q={kind:"RECORDING",targetId:id},body={...q,enabled:true},date="2026-12-21T12:00:00Z";
const status=n=>e=>e?.getStatus?.()===n;
function setup(queue,configured=true){
  const calls=[];
  const db={getClient:()=>({$queryRaw:async(strings,...values)=>{
    calls.push({sql:strings.join("?"),values});
    const next=queue.shift();if(next instanceof Error)throw next;
    return next;
  }})};
  return {service:new ListenerFavoritesService(db,{isConfigured:()=>configured}),calls};
}
test("recording and release pages are sanitized and use only the session hash",async()=>{
 const f=setup([[{state:"OK",items:[{id,title:"Titre QA",duration_seconds:200,genre_name:null,favorited_at:date,userId:"secret"}],has_more:true}],
 [{state:"OK",items:[{id,title:"Album QA",slug:"album-qa",type:"ALBUM",favorited_at:date,token:"secret"}],has_more:false}]]);
 assert.deepEqual(await f.service.list(bearer,{kind:"RECORDING",page:"2",limit:"1"}),{kind:"RECORDING",items:[{id,title:"Titre QA",durationSeconds:200,genreName:null,favoritedAt:date}],hasMore:true});
 assert.deepEqual(f.calls[0].values,[hash,"RECORDING",2,1]);
 assert.deepEqual(await f.service.list(bearer,{kind:"RELEASE",page:"1",limit:"20"}),{kind:"RELEASE",items:[{id,title:"Album QA",slug:"album-qa",type:"ALBUM",favoritedAt:date}],hasMore:false});
});
test("status and idempotent enabled state are parameterized",async()=>{
 const f=setup([[{state:"OK",is_favorite:false}],[{state:"OK",is_favorite:true}],[{state:"OK",is_favorite:false}]]);
 assert.deepEqual(await f.service.status(bearer,q),{isFavorite:false});
 assert.deepEqual(await f.service.set(bearer,body),{isFavorite:true});
 assert.deepEqual(await f.service.set(bearer,{...body,enabled:false}),{isFavorite:false});
 assert.deepEqual(f.calls.map(c=>c.values),[[hash,"RECORDING",id],[hash,"RECORDING",id,true],[hash,"RECORDING",id,false]]);
 assert.match(f.calls[1].sql,/kodoro_auth\.set_listener_favorite/);
});
test("reject injected identity, non-UUID, ambiguous pagination, non-boolean and unknown kind",async()=>{
 const f=setup([]);
 for(const bad of [{...body,userId:id},{...body,targetId:"demo-1"},{...body,kind:"ARTIST"},{...body,enabled:"true"}])
  await assert.rejects(f.service.set(bearer,bad),status(400));
 for(const bad of [{kind:"RECORDING",page:"0",limit:"20"},{kind:"RECORDING",page:["1","2"],limit:"20"},{kind:"RELEASE",page:"1",limit:"51"},{kind:"RELEASE",page:"1",limit:"2",userId:id}])
  await assert.rejects(f.service.list(bearer,bad),status(400));
 await assert.rejects(f.service.status(undefined,q),status(401));assert.equal(f.calls.length,0);
});
test("SQL errors and malformed successes are never exposed",async()=>{
 const f=setup([[{state:"UNAUTHORIZED"}],[{state:"NOT_FOUND"}],[{state:"INVALID"}],new Error("private SQL"),[{state:"OK",is_favorite:false}],[]]);
 for(const n of [401,404,400,503,503,503])await assert.rejects(f.service.set(bearer,body),status(n));
});
test("local-only gate and direct browser Origin refusal",async()=>{
 const f=setup([]);
 const c=new ListenerFavoritesController(f.service);
 assert.throws(()=>c.set(bearer,"http://127.0.0.1:3001",body),status(403));
 await assert.rejects(setup([],false).service.set(bearer,body),status(503));
 const old=process.env.NODE_ENV;process.env.NODE_ENV="production";
 try{await assert.rejects(f.service.set(bearer,body),status(503));}finally{process.env.NODE_ENV=old;}
 assert.equal(f.calls.length,0);
});
