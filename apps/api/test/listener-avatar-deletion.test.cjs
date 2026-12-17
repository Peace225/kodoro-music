require("reflect-metadata");
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {randomUUID}=require("node:crypto");
const {ListenerAvatarStorageService}=require("../dist/modules/auth/services/listener-avatar-storage.service");
const storage=new ListenerAvatarStorageService();
let root,prior;
test.before(async()=>{prior=process.env.KODORO_LOCAL_AVATAR_DIR;root=await fs.mkdtemp(path.join(os.tmpdir(),"kodoro-deletion-avatar-"));process.env.KODORO_LOCAL_AVATAR_DIR=root;});
test.after(async()=>{if(prior===undefined)delete process.env.KODORO_LOCAL_AVATAR_DIR;else process.env.KODORO_LOCAL_AVATAR_DIR=prior;await fs.rm(root,{recursive:true,force:true});});
test("delete account current and orphan canonical avatar files but preserve other user's image",async()=>{
  const user=randomUUID(),other=randomUUID(),data=Buffer.from("QA");
  const k1=await storage.save(user,data),k2=await storage.save(user,data),foreign=await storage.save(other,data);
  assert.equal(await storage.purgeDeletedAccount(user,foreign),false);
  assert.equal(await storage.purgeDeletedAccount(user,k1),true);
  for(const key of [k1,k2])await assert.rejects(fs.stat(path.join(root,key)),e=>e?.code==="ENOENT");
  assert.deepEqual(await storage.read(other,foreign),data);
  assert.equal(await storage.purgeDeletedAccount(user,k1),true);
});
test("unexpected file is retained and cleanup is reported as pending",async()=>{
  const user=randomUUID(),key=await storage.save(user,Buffer.from("QA")),foreign=path.join(root,user,"unmanaged.txt");
  await fs.writeFile(foreign,"unmanaged",{mode:0o600});
  assert.equal(await storage.purgeDeletedAccount(user,key),false);
  assert.equal(await fs.readFile(foreign,"utf8"),"unmanaged");
  await assert.rejects(fs.stat(path.join(root,key)),e=>e?.code==="ENOENT");
  assert.equal(await storage.purgeDeletedAccount("../",null),false);
});
test("symlink destination is never followed",async()=>{
  const user=randomUUID(),other=randomUUID(),key=await storage.save(other,Buffer.from("QA"));
  await fs.symlink(path.join(root,other),path.join(root,user),"dir");
  assert.equal(await storage.purgeDeletedAccount(user,null),false);
  assert.deepEqual(await storage.read(other,key),Buffer.from("QA"));
});
