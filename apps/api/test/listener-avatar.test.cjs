require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {randomUUID}=require("node:crypto");
const sharp=require("sharp");
const {ListenerAvatarStorageService,MAX_AVATAR_BYTES}=require("../dist/modules/auth/services/listener-avatar-storage.service");
const storage=new ListenerAvatarStorageService();
const status=n=>e=>e?.getStatus?.()===n;
let root,prior;
test.before(async()=>{prior=process.env.KODORO_LOCAL_AVATAR_DIR;root=await fs.mkdtemp(path.join(os.tmpdir(),"kodoro-avatar-test-"));process.env.KODORO_LOCAL_AVATAR_DIR=root;});
test.after(async()=>{if(prior===undefined)delete process.env.KODORO_LOCAL_AVATAR_DIR;else process.env.KODORO_LOCAL_AVATAR_DIR=prior;await fs.rm(root,{recursive:true,force:true});});
test("normalize real PNG to private 512x512 WebP, store, replace/read/remove",async()=>{
  const input=await sharp({create:{width:64,height:32,channels:3,background:"#ff783e"}}).png().toBuffer();
  const result=await storage.normalize({buffer:input,size:input.length,mimetype:"image/png"});
  const data=await sharp(result).metadata();
  assert.equal(data.format,"webp");assert.equal(data.width,512);assert.equal(data.height,512);
  const user=randomUUID(),foreign=randomUUID(),key=await storage.save(user,result);
  assert.equal(storage.isOwnedKey(user,key),true);
  assert.equal(storage.isOwnedKey(foreign,key),false);
  assert.deepEqual(await storage.read(user,key),result);
  await assert.rejects(storage.read(foreign,key),status(404));
  await storage.remove(foreign,key);
  assert.deepEqual(await storage.read(user,key),result);
  await storage.remove(user,key);
  await assert.rejects(storage.read(user,key),status(404));
});
test("reject fake images, SVG, wrong content and oversized files",async()=>{
  for(const [buffer,mimetype] of [
    [Buffer.from("<svg/>"),"image/svg+xml"],
    [Buffer.from("not an image"),"image/png"],
    [Buffer.alloc(MAX_AVATAR_BYTES+1),"image/jpeg"]
  ])await assert.rejects(storage.normalize({buffer,size:buffer.length,mimetype}),status(400));
  const png=await sharp({create:{width:8,height:8,channels:3,background:"#fff"}}).png().toBuffer();
  await assert.rejects(storage.normalize({buffer:png,size:png.length,mimetype:"image/jpeg"}),status(400));
  await assert.rejects(storage.read(randomUUID(),"../secret.webp"),status(404));
});
