"use strict";
require("reflect-metadata");

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseEnv } = require("node:util");
const { startLocalOfficialQuality } = require("./local-official-quality.cjs");
const { randomBytes, randomUUID, createHash, randomInt } = require("node:crypto");

const repo = path.resolve(__dirname, "../../..");
const mode = process.argv[2] ?? "--check";

function targetMatches(value, role) {
  if (typeof value !== "string") return false;
  try {
    const target = new URL(value.trim());
    return target.protocol === "postgresql:" &&
      target.hostname === "127.0.0.1" &&
      target.port === "5434" &&
      target.pathname === "/kodoro_music_dev" &&
      target.username === role &&
      target.search === "?schema=public" &&
      target.hash === "";
  } catch { return false; }
}

function getLocalUrl(role) {
  const explicitName = role === "kodoro_dev" ? "KODORO_LOCAL_ADMIN_URL" : "KODORO_LOCAL_APP_URL";
  const explicit = process.env[explicitName];
  if (explicit !== undefined) {
    if (!targetMatches(explicit,role)) throw new Error("Local database override has an unexpected target");
    return explicit.trim();
  }
  if (targetMatches(process.env.DATABASE_URL,role)) return process.env.DATABASE_URL.trim();

  const appFiles = ["apps/api/.env","apps/api/.env.local","apps/api/.env.development"];
  const dbFiles = ["packages/database/.env","packages/database/.env.local"];
  const names = role === "kodoro_app"
    ? [...appFiles, ".env", ".env.local", ...dbFiles]
    : [...dbFiles, ".env", ".env.local", ...appFiles];

  const matches = new Map();
  for (const relative of names) {
    const file = path.join(repo,relative);
    if (!fs.existsSync(file)) continue;
    const parsed = parseEnv(fs.readFileSync(file,"utf8"));
    for (const value of Object.values(parsed)) {
      if (targetMatches(value,role) && !matches.has(value.trim())) {
        matches.set(value.trim(),relative);
      }
    }
  }

  if (matches.size === 1) {
    const [url,source] = matches.entries().next().value;
    console.log(`LOCAL DB ROLE ${role}: configuration found in ${source}`);
    return url;
  }
  if (matches.size > 1) {
    throw new Error(`Several local URLs match ${role}. Set ${explicitName} locally without printing its value.`);
  }
  throw new Error(`No matching local URL for ${role}. Set ${explicitName} locally, never share the secret.`);
}

function setEphemeralKeys() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Local simulator cannot run in production");
  }
  process.env.NODE_ENV = "development";
  process.env.KODORO_LOCAL_EXPRESS_AUTH = "1";
  // Independent temporary keys. Never stored or printed.
  process.env.KODORO_OTP_HMAC_KEY = randomBytes(32).toString("hex");
  process.env.KODORO_OTP_RATE_HMAC_KEY = randomBytes(32).toString("hex");
  process.env.KODORO_OTP_HMAC_KEY_VERSION = "1";
}

function adminClient() {
  const {createPrismaClient} = require("@kodoro/database/prisma");
  return createPrismaClient({
    connectionString: getLocalUrl("kodoro_dev"),
    maxConnections: 2,
    connectionTimeoutMs: 5000,
    idleTimeoutMs: 30000
  });
}

async function assertIdentity(client, role) {
  const data = await client.$queryRaw`SELECT current_database() AS database, current_user AS username`;
  assert.equal(data.length,1,"Expected exactly one database identity");
  assert.equal(data[0].database,"kodoro_music_dev","Unexpected database");
  assert.equal(data[0].username,role,"Unexpected PostgreSQL role");
}

function fixtureDocs(termsId, privacyId, suffix) {
  return [
    {
      id:termsId,type:"TERMS_OF_SERVICE",version:`QA-OTP-TERMS-${suffix}`,
      title:"QA local — Conditions de test (non officielles)",
      content:"Document fictif pour tester le consentement en environnement local KODORO MUSIC."
    },
    {
      id:privacyId,type:"PRIVACY_POLICY",version:`QA-OTP-PRIVACY-${suffix}`,
      title:"QA local — Confidentialite de test (non officielle)",
      content:"Document fictif de simulation locale. Aucune politique de confidentialite officielle."
    }
  ];
}

function docHash(doc) {
  return createHash("sha256").update(doc.content,"utf8").digest("hex");
}

async function insertDocs(client, docs, reuse = false) {
  for (const doc of docs) {
    if (reuse) {
      await client.$executeRaw`
        INSERT INTO public.auth_legal_documents
          (id,type,version,locale,title,"contentHash","isActive","publishedAt")
        VALUES (${doc.id}::uuid,${doc.type}::public."AuthLegalDocumentType",${doc.version},'fr',
          ${doc.title},${docHash(doc)},true,clock_timestamp())
        ON CONFLICT (id) DO NOTHING
      `;
    } else {
      await client.$executeRaw`
        INSERT INTO public.auth_legal_documents
          (id,type,version,locale,title,"contentHash","isActive","publishedAt")
        VALUES (${doc.id}::uuid,${doc.type}::public."AuthLegalDocumentType",${doc.version},'fr',
          ${doc.title},${docHash(doc)},true,clock_timestamp())
      `;
    }
    const rows = await client.$queryRaw`
      SELECT type::text AS type,version,locale,title,"contentHash" AS hash,
        "isActive" AND "publishedAt" <= clock_timestamp() AS active
      FROM public.auth_legal_documents WHERE id=${doc.id}::uuid
    `;
    const row = rows[0];
    if (rows.length !== 1 || !row || row.type !== doc.type ||
      row.version !== doc.version || row.locale !== "fr" || row.title !== doc.title ||
      row.hash !== docHash(doc) || row.active !== true) {
      throw new Error("Unexpected local legal fixture; no existing document will be overwritten");
    }
  }
}

// A test-only override installed into one local Nest process or test instance.
// The production module continues binding DisabledSmsDeliveryService.
function installSimulator(app, allowedPhone, onCode) {
  const {
    SmsDeliveryService,
    DisabledSmsDeliveryService
  } = require("../dist/modules/auth/services/sms-delivery.service");

  const sms = app.get(SmsDeliveryService);
  assert.ok(sms instanceof DisabledSmsDeliveryService,"Expected disabled SMS provider");

  sms.isConfigured = () => true;
  const deliver=async(input,purpose)=>{
    if (input?.phoneE164 !== allowedPhone || !/^[0-9]{6}$/.test(input?.code ?? "")) {
      throw new Error("Phone not permitted by local simulator");
    }
    onCode({...input,purpose});
    return {reference:`local-simulator-${randomUUID()}`};
  };
  sms.sendRegistrationCode=input=>deliver(input,"REGISTRATION");
  sms.sendDeletionCode=input=>deliver(input,"ACCOUNT_DELETION");
}

async function post(base, route, body, expectedStatus) {
  const response = await fetch(`${base}/${route}`,{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify(body),
    signal:AbortSignal.timeout(15000)
  });
  assert.equal(response.status,expectedStatus,`Unexpected HTTP status on ${route}`);
  const data = await response.json();
  return { data, headers: response.headers };
}

async function check() {
  setEphemeralKeys();
  const {createApp} = require("../dist/app");
  const {DatabaseService} = require("../dist/database/database.service");
  const {OtpCryptoService} = require("../dist/modules/auth/services/otp-crypto.service");

  const admin = adminClient();
  const termsId = randomUUID();
  const privacyId = randomUUID();
  const docs = fixtureDocs(termsId,privacyId,randomUUID());
  const phone = "+999" + randomInt(0,1_000_000_000).toString().padStart(9,"0") + "01";
  const username = "qa_http_" + randomUUID().replaceAll("-","");
  const deviceId = randomUUID();

  let challengeId;
  let userId;
  const rollback = new Error(`QA_ROLLBACK_${randomUUID()}`);

  try {
    await assertIdentity(admin,"kodoro_dev");

    try {
      await admin.$transaction(async tx => {
        await insertDocs(tx,docs);
        // Actual HTTP handlers use this test transaction under the normal application role.
        await tx.$executeRawUnsafe("SET LOCAL ROLE kodoro_app");
        await assertIdentity(tx,"kodoro_app");
        console.log("OK: actual database transaction under kodoro_app");

        const app = await createApp();
        let appClosed = false;
        async function closeTestApp() {
          if (appClosed) return;
          appClosed = true;
          await app.close();
        }
        let deliveredCode;
        let deliveries = 0;
        try {
          app.get(DatabaseService).getClient = () => tx;
          installSimulator(app,phone,input => {
            deliveries++;
            deliveredCode = input.code;
          });
          await app.listen(0,"127.0.0.1");
          const address = app.getHttpServer().address();
          assert.ok(address && typeof address !== "string","Expected local HTTP listener");
          const rootUrl = `http://127.0.0.1:${address.port}/api/v1`;
          const base = `${rootUrl}/auth/registration`;

          const ready = await fetch(`${rootUrl}/health/ready`,{signal:AbortSignal.timeout(10000)});
          assert.equal(ready.status,200,"Database readiness failed");
          await ready.arrayBuffer();
          console.log("OK: HTTP database readiness");

          const request = await post(base,"otp/request",{phoneE164:phone,deviceId},202);
          challengeId = request.data.challengeId;
          assert.equal(typeof challengeId,"string");
          assert.equal(deliveries,1);
          assert.ok(/^[0-9]{6}$/.test(deliveredCode ?? ""),"Simulator should receive six digits");
          assert.ok(request.data.expiresInSeconds > 0 && request.data.expiresInSeconds <= 300);
          assert.equal(Object.hasOwn(request.data,"code"),false);
          assert.equal(request.headers.get("cache-control"),"no-store");
          console.log("OK: HTTP 202, code delivered only to in-memory simulator");

          await post(base,"otp/request",{phoneE164:phone,deviceId},429);
          assert.equal(deliveries,1);
          console.log("OK: HTTP 429 on immediate resend");

          const wrongCode = deliveredCode === "000000" ? "000001" : "000000";
          await post(base,"otp/verify",{challengeId,code:wrongCode},400);
          console.log("OK: HTTP 400 on incorrect code");

          const verified = await post(base,"otp/verify",{challengeId,code:deliveredCode},200);
          const grant = verified.data.registrationGrant;
          assert.ok(typeof grant === "string" && /^[A-Za-z0-9_-]{43}$/.test(grant),"Expected opaque grant");
          assert.equal(verified.headers.get("cache-control"),"no-store");
          await post(base,"otp/verify",{challengeId,code:deliveredCode},400);
          console.log("OK: HTTP 200 on verification and 400 on OTP replay");

          const registered = await post(base,"phone",{
            accountType:"FAN",registrationGrant:grant,
            username,displayName:"QA HTTP Listener",countryCode:"CF",
            password:"Qa!9-" + randomBytes(24).toString("base64url"),
            termsDocumentId:termsId,privacyDocumentId:privacyId,
            acceptedTerms:true,acceptedPrivacy:true
          },201);
          userId = registered.data.userId;
          assert.equal(typeof userId,"string","Expected user ID");
          console.log("OK: HTTP 201 on phone registration");

          await closeTestApp();
          await tx.$executeRawUnsafe("RESET ROLE");
          await assertIdentity(tx,"kodoro_dev");

          const rows = await tx.$queryRaw`
            SELECT u.email,p."phoneE164" AS phone,a."passwordHash" AS password_hash,
                   c.status::text AS otp_status,c."codeHash" AS otp_hash,c.attempts,
                   g."tokenHash" AS grant_hash,
                   c."consumedAt" IS NOT NULL AS challenge_consumed,
                   g."consumedAt" IS NOT NULL AS grant_consumed,
                   (SELECT count(*)::int FROM public.auth_consents s WHERE s."userId"=u.id) AS consents,
                   (SELECT count(*)::int FROM public.user_roles r WHERE r."userId"=u.id) AS roles,
                   EXISTS (SELECT 1 FROM public.user_roles r WHERE r."userId"=u.id AND r.role='FAN') AS fan,
                   EXISTS (SELECT 1 FROM public.listener_profiles l WHERE l."userId"=u.id) AS listener,
                   EXISTS (SELECT 1 FROM public.auth_consents s WHERE s."userId"=u.id AND s."documentId"=${termsId}::uuid) AS terms,
                   EXISTS (SELECT 1 FROM public.auth_consents s WHERE s."userId"=u.id AND s."documentId"=${privacyId}::uuid) AS privacy
            FROM public.users u
            JOIN public.auth_phone_identities p ON p."userId"=u.id
            JOIN public.auth_credentials a ON a."userId"=u.id
            JOIN public.auth_otp_challenges c ON c.id=${challengeId}::uuid AND c."phoneE164"=p."phoneE164"
            JOIN public.auth_registration_grants g ON g."challengeId"=c.id
            WHERE u.id=${userId}::uuid
          `;
          assert.equal(rows.length,1,"Expected fully registered account");
          const row = rows[0];
          assert.equal(row.email,null);
          assert.ok(row.phone === phone,"Phone mismatch");
          assert.ok(row.password_hash.startsWith("$argon2id$"),"Password hash algorithm mismatch");
          assert.equal(row.otp_status,"VERIFIED");
          assert.equal(row.attempts,1);
          assert.equal(row.consents,2);
          assert.equal(row.roles,1);
          assert.ok(row.fan && row.listener && row.terms && row.privacy,"Profile/consent incomplete");
          assert.ok(row.challenge_consumed && row.grant_consumed,"Tokens not consumed");
          const crypto = new OtpCryptoService();
          assert.ok(row.otp_hash === crypto.hashCode(challengeId,deliveredCode).codeHash,"OTP HMAC mismatch");
          assert.ok(row.grant_hash === crypto.hashGrant(grant),"Grant digest mismatch");
          console.log("OK: actual SQL records, Argon2id, HMAC, FAN role, phone and both consents");
        } finally {
          await closeTestApp();
        }
        // Deliberately throw so Prisma rolls back the whole interactive transaction.
        throw rollback;
      },{maxWait:10000,timeout:90000});
      throw new Error("Transaction unexpectedly committed");
    } catch (error) {
      if (error !== rollback && error?.message !== rollback.message) throw error;
    }

    const cleanup = await admin.$queryRaw`
      SELECT
        (SELECT count(*)::int FROM public.users WHERE username=${username}) AS users,
        (SELECT count(*)::int FROM public.auth_phone_identities WHERE "phoneE164"=${phone}) AS phones,
        (SELECT count(*)::int FROM public.auth_otp_challenges WHERE id=${challengeId}::uuid) AS challenges,
        (SELECT count(*)::int FROM public.auth_registration_grants WHERE "challengeId"=${challengeId}::uuid) AS grants,
        (SELECT count(*)::int FROM public.auth_legal_documents WHERE id IN (${termsId}::uuid,${privacyId}::uuid)) AS docs
    `;
    assert.ok(Object.values(cleanup[0]).every(count => count === 0),"QA rows survived rollback");

    console.log("OK: rollback verified; zero test records retained");
    console.log("LOCAL OTP END-TO-END SUCCESS. NO REAL SMS. NO ACCOUNT RETAINED.");
  } finally {
    await admin.$disconnect();
  }
}

// Runs in local-otp-simulator.cjs, using its verified local database helpers.
async function checkExpress() {
  setEphemeralKeys();
  const {createApp}=require("../dist/app");
  const {DatabaseService}=require("../dist/database/database.service");
  const admin=adminClient();
  const termsId=randomUUID(),privacyId=randomUUID();
  const phone="+999"+randomInt(0,1_000_000_000).toString().padStart(9,"0")+"09";
  const docs=fixtureDocs(termsId,privacyId,randomUUID());
  const rollback=new Error("QA_EXPRESS_ROLLBACK_"+randomUUID());
  const challengeIds=[];
  let userId;
  try {
    await assertIdentity(admin,"kodoro_dev");
    try {
      await admin.$transaction(async tx=>{
        await insertDocs(tx,docs);
        await tx.$executeRawUnsafe("SET LOCAL ROLE kodoro_app");
        await assertIdentity(tx,"kodoro_app");
        const app=await createApp();
        let deliveredCode;
        try {
          app.get(DatabaseService).getClient=()=>tx;
          installSimulator(app,phone,input=>{deliveredCode=input.code;});
          await app.listen(0,"127.0.0.1");
          const root="http://127.0.0.1:"+app.getHttpServer().address().port+"/api/v1/auth";
          const base=root+"/registration";
          const session=async(token,expected)=>{
            const response=await fetch(root+"/session",{
              headers:token?{authorization:"Bearer "+token}:{},
              signal:AbortSignal.timeout(15000)
            });
            assert.equal(response.status,expected,"Unexpected session HTTP status");
            return response.json();
          };
          const logout=async token=>{
            const response=await fetch(root+"/session/logout",{method:"POST",
              headers:{authorization:"Bearer "+token},signal:AbortSignal.timeout(15000)});
            assert.equal(response.status,204,"Logout HTTP status");
          };
          const request=await post(base,"otp/request",{phoneE164:phone},202);
          challengeIds.push(request.data.challengeId);
          const body={challengeId:challengeIds[0],code:deliveredCode,termsDocumentId:termsId,
            privacyDocumentId:privacyId,acceptedTerms:true,acceptedPrivacy:true};
          assert.ok(/^[0-9]{6}$/.test(deliveredCode),"OTP delivered in memory");
          const crossOrigin=await fetch(base+"/express",{method:"POST",
            headers:{"content-type":"application/json",origin:"http://127.0.0.1:3001"},
            body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
          assert.equal(crossOrigin.status,403,"Cross-origin browser bearer issuance must be forbidden");
          await crossOrigin.arrayBuffer();
          await post(base,"express",{...body,acceptedTerms:false},400);
          await post(base,"express",{...body,code:deliveredCode==="000000"?"000001":"000000"},400);
          const result=await post(base,"express",body,200);
          const token=result.data.sessionToken;
          userId=result.data.userId;
          assert.ok(typeof token==="string"&&/^[A-Za-z0-9_-]{43}$/.test(token),"Opaque bearer expected");
          assert.equal(result.data.created,true);
          assert.equal(result.data.accountType,"FAN");
          assert.equal(Object.hasOwn(result.data,"registrationGrant"),false);
          assert.equal(result.headers.get("cache-control"),"no-store");
          await post(base,"express",body,400);
          await session(undefined,401);
          await session(randomBytes(32).toString("base64url"),401);
          const current=await session(token,200);
          assert.equal(current.userId,userId);
          assert.equal(Object.hasOwn(current,"sessionToken"),false);
          await logout(token);
          await session(token,401);
          console.log("OK: HTTP OTP, express FAN signup, session, replay, logout");

          await tx.$executeRawUnsafe("RESET ROLE");
          await assertIdentity(tx,"kodoro_dev");
          const digest=createHash("sha256").update(token,"utf8").digest("hex");
          const stored=createHash("sha256").update("phone_otp:v1:"+digest,"utf8").digest("hex");
          const rows=await tx.$queryRaw`
            SELECT u.email,u."displayName",u."countryCode",
              (SELECT count(*)::int FROM public.auth_credentials c WHERE c."userId"=u.id) AS credentials,
              (SELECT count(*)::int FROM public.auth_consents c WHERE c."userId"=u.id) AS consents,
              (SELECT count(*)::int FROM public.user_roles r WHERE r."userId"=u.id AND r.role='FAN') AS fan,
              (SELECT count(*)::int FROM public.auth_sessions s WHERE s."userId"=u.id
                AND s."refreshTokenHash"=${stored}::text AND s."revokedAt" IS NOT NULL) AS revoked
            FROM public.users u WHERE u.id=${userId}::uuid
          `;
          assert.equal(rows.length,1);
          const r=rows[0];
          assert.ok(r.email===null&&r.displayName===null&&r.countryCode===null,"Unexpected required profile data");
          assert.equal(r.credentials,0);
          assert.equal(r.consents,2);
          assert.equal(r.fan,1);
          assert.equal(r.revoked,1);
          console.log("OK: actual database has no password, no personal profile fields, two consents and scoped session hash");

          // Only this synthetic challenge's cooldown is advanced. All changes
          // are part of the rollback transaction, never the normal database.
          await tx.$executeRaw`UPDATE public.auth_otp_challenges SET "resendAfter"="createdAt"+interval '1 millisecond'
            WHERE id=${challengeIds[0]}::uuid`;
          await tx.$executeRawUnsafe("SET LOCAL ROLE kodoro_app");
          await assertIdentity(tx,"kodoro_app");
          const next=await post(base,"otp/request",{phoneE164:phone},202);
          challengeIds.push(next.data.challengeId);
          const again=await post(base,"express",{...body,challengeId:challengeIds[1],code:deliveredCode},200);
          assert.equal(again.data.created,false);
          assert.equal(again.data.userId,userId);
          await session(again.data.sessionToken,200);
          await logout(again.data.sessionToken);
          await session(again.data.sessionToken,401);
          console.log("OK: HTTP returning listener reuses account");
        } finally {await app.close();}
        throw rollback;
      },{maxWait:10000,timeout:90000});
      throw new Error("Transaction unexpectedly committed");
    } catch (error) {
      if(error!==rollback&&error?.message!==rollback.message) throw error;
    }
    const cleanup=await admin.$queryRaw`
      SELECT (SELECT count(*)::int FROM public.users WHERE id=${userId}::uuid) AS users,
        (SELECT count(*)::int FROM public.auth_phone_identities WHERE "phoneE164"=${phone}) AS phones,
        (SELECT count(*)::int FROM public.auth_sessions WHERE "userId"=${userId}::uuid) AS sessions,
        (SELECT count(*)::int FROM public.auth_legal_documents WHERE id IN (${termsId}::uuid,${privacyId}::uuid)) AS docs
    `;
    assert.ok(Object.values(cleanup[0]).every(n=>n===0),"QA rows survived rollback");
    console.log("LOCAL EXPRESS END-TO-END SUCCESS. NO REAL SMS. NO ACCOUNT RETAINED.");
  } finally {await admin.$disconnect();}
}

async function checkProfile(){
  setEphemeralKeys();
  const fsp=require("node:fs/promises"),os=require("node:os"),sharp=require("sharp");
  const avatarRoot=await fsp.mkdtemp(path.join(os.tmpdir(),"kodoro-profile-http-"));
  const prior=process.env.KODORO_LOCAL_AVATAR_DIR;
  process.env.KODORO_LOCAL_AVATAR_DIR=avatarRoot;
  const {createApp}=require("../dist/app");
  const {DatabaseService}=require("../dist/database/database.service");
  const admin=adminClient(),termsId=randomUUID(),privacyId=randomUUID();
  const phone="+999"+randomInt(0,1_000_000_000).toString().padStart(9,"0")+"07";
  const docs=fixtureDocs(termsId,privacyId,randomUUID()),rollback=new Error("QA_PROFILE_ROLLBACK_"+randomUUID());
  let userId;
  try{
    await assertIdentity(admin,"kodoro_dev");
    try{
      await admin.$transaction(async tx=>{
        await insertDocs(tx,docs);
        await tx.$executeRawUnsafe("SET LOCAL ROLE kodoro_app");
        await assertIdentity(tx,"kodoro_app");
        const app=await createApp();
        let otp;
        try{
          app.get(DatabaseService).getClient=()=>tx;
          installSimulator(app,phone,input=>{otp=input.code;});
          await app.listen(0,"127.0.0.1");
          const auth="http://127.0.0.1:"+app.getHttpServer().address().port+"/api/v1/auth";
          const q=await post(auth+"/registration","otp/request",{phoneE164:phone},202);
          const r=await post(auth+"/registration","express",{challengeId:q.data.challengeId,code:otp,
            termsDocumentId:termsId,privacyDocumentId:privacyId,acceptedTerms:true,acceptedPrivacy:true},200);
          userId=r.data.userId;
          const headers={authorization:"Bearer "+r.data.sessionToken};
          const request=async(route,expected,init={})=>{
            const response=await fetch(auth+route,{...init,headers:{...headers,...init.headers},signal:AbortSignal.timeout(15000)});
            assert.equal(response.status,expected,"Unexpected profile HTTP status on "+route);
            return response;
          };
          const noAuth=await fetch(auth+"/profile",{signal:AbortSignal.timeout(10000)});
          assert.equal(noAuth.status,401);
          await noAuth.arrayBuffer();
          const initial=await (await request("/profile",200)).json();
          assert.equal(initial.userId,userId);
          assert.equal(initial.hasAvatar,false);
          const profile={username:"qa_profile_"+randomUUID().replaceAll("-",""),displayName:"QA auditeur",countryCode:"CI",biography:"QA local"};
          const updated=await (await request("/profile",200,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify(profile)})).json();
          assert.equal(updated.displayName,profile.displayName);
          assert.equal(updated.username,profile.username);
          assert.equal(updated.countryCode,"CI");
          console.log("OK: HTTP own profile read and update");
          const png=await sharp({create:{width:40,height:20,channels:3,background:"#ff783e"}}).png().toBuffer();
          const form=new FormData();
          form.set("photo",new Blob([png],{type:"image/png"}),"qa.png");
          const uploaded=await (await request("/profile/avatar",200,{method:"POST",body:form})).json();
          assert.equal(uploaded.hasAvatar,true);
          assert.equal(Object.hasOwn(uploaded,"avatarKey"),false);
          const image=await request("/profile/avatar",200);
          assert.ok(image.headers.get("content-type")?.startsWith("image/webp"));
          const metadata=await sharp(Buffer.from(await image.arrayBuffer())).metadata();
          assert.equal(metadata.width,512);assert.equal(metadata.height,512);
          await tx.$executeRawUnsafe("RESET ROLE");
          const stored=await tx.$queryRaw`SELECT "avatarKey" AS key FROM public.listener_profiles WHERE "userId"=${userId}::uuid`;
          assert.equal(stored.length,1);
          assert.ok(typeof stored[0].key==="string"&&stored[0].key.startsWith(userId+"/"),"Owned avatar object key expected");
          const storedFile=path.join(avatarRoot,stored[0].key);
          assert.ok((await fsp.stat(storedFile)).isFile());
          await tx.$executeRawUnsafe("SET LOCAL ROLE kodoro_app");
          const removed=await (await request("/profile/avatar",200,{method:"DELETE"})).json();
          assert.equal(removed.hasAvatar,false);
          await assert.rejects(fsp.stat(storedFile),e=>e?.code==="ENOENT");
          await (await request("/profile/avatar",404)).arrayBuffer();
          await (await request("/session/logout",204,{method:"POST"})).arrayBuffer();
          await (await request("/profile",401)).arrayBuffer();
          console.log("OK: actual multipart PNG, private WebP storage, SQL reference, removal and revoked session");
        }finally{await app.close();}
        throw rollback;
      },{maxWait:10000,timeout:90000});
      throw new Error("Transaction unexpectedly committed");
    }catch(error){if(error!==rollback&&error?.message!==rollback.message)throw error;}
    const cleanup=await admin.$queryRaw`SELECT
      (SELECT count(*)::int FROM public.users WHERE id=${userId}::uuid) AS users,
      (SELECT count(*)::int FROM public.listener_profiles WHERE "userId"=${userId}::uuid) AS profiles,
      (SELECT count(*)::int FROM public.auth_phone_identities WHERE "phoneE164"=${phone}) AS phones,
      (SELECT count(*)::int FROM public.auth_sessions WHERE "userId"=${userId}::uuid) AS sessions`;
    assert.ok(Object.values(cleanup[0]).every(v=>v===0),"QA records survived rollback");
    console.log("LOCAL PROFILE END-TO-END SUCCESS. NO QA ACCOUNT OR FILE RETAINED.");
  }finally{
    await admin.$disconnect();
    if(prior===undefined)delete process.env.KODORO_LOCAL_AVATAR_DIR;else process.env.KODORO_LOCAL_AVATAR_DIR=prior;
    await fsp.rm(avatarRoot,{recursive:true,force:true});
  }
}

async function checkSettings(){
  setEphemeralKeys();
  const fsp=require("node:fs/promises"),os=require("node:os"),sharp=require("sharp");
  const avatarRoot=await fsp.mkdtemp(path.join(os.tmpdir(),"kodoro-settings-http-"));
  const prior=process.env.KODORO_LOCAL_AVATAR_DIR;
  process.env.KODORO_LOCAL_AVATAR_DIR=avatarRoot;
  const {createApp}=require("../dist/app");
  const {DatabaseService}=require("../dist/database/database.service");
  const {ListenerAvatarStorageService}=require("../dist/modules/auth/services/listener-avatar-storage.service");
  const admin=adminClient(),termsId=randomUUID(),privacyId=randomUUID();
  const phone="+999"+randomInt(0,1_000_000_000).toString().padStart(9,"0")+"08";
  const docs=fixtureDocs(termsId,privacyId,randomUUID()),rollback=new Error("QA_SETTINGS_ROLLBACK_"+randomUUID());
  let userId;
  try{
    await assertIdentity(admin,"kodoro_dev");
    try{
      await admin.$transaction(async tx=>{
        const existing=await tx.$queryRaw`SELECT count(*)::int AS n FROM public.auth_phone_identities WHERE "phoneE164"=${phone}`;
        assert.equal(existing[0].n,0,"QA phone collision; no account modified");
        await insertDocs(tx,docs);
        await tx.$executeRawUnsafe("SET LOCAL ROLE kodoro_app");
        await assertIdentity(tx,"kodoro_app");
        const app=await createApp();
        let registrationCode,deletionCode;
        try{
          app.get(DatabaseService).getClient=()=>tx;
          installSimulator(app,phone,input=>{
            if(input.purpose==="ACCOUNT_DELETION")deletionCode=input.code;
            else registrationCode=input.code;
          });
          await app.listen(0,"127.0.0.1");
          const auth="http://127.0.0.1:"+app.getHttpServer().address().port+"/api/v1/auth";
          const q=await post(auth+"/registration","otp/request",{phoneE164:phone},202);
          const r=await post(auth+"/registration","express",{challengeId:q.data.challengeId,code:registrationCode,
            termsDocumentId:termsId,privacyDocumentId:privacyId,acceptedTerms:true,acceptedPrivacy:true},200);
          assert.equal(r.data.created,true,"QA fixture must be a new account");
          userId=r.data.userId;
          const bearer="Bearer "+r.data.sessionToken;
          const request=async(route,expected,init={})=>{
            const response=await fetch(auth+route,{...init,
              headers:{authorization:bearer,...init.headers},signal:AbortSignal.timeout(15000)});
            assert.equal(response.status,expected,"Unexpected settings HTTP status on "+route);
            return response;
          };
          const json=(method,body,headers={})=>({method,headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)});
          await (await request("/settings/language",401,json("PATCH",{preferredLanguage:"en"},{authorization:""}))).arrayBuffer();
          await (await request("/settings/language",403,json("PATCH",{preferredLanguage:"en"},{origin:"http://127.0.0.1:3001"}))).arrayBuffer();
          await (await request("/settings/language",400,json("PATCH",{preferredLanguage:"xx"}))).arrayBuffer();
          assert.deepEqual(await (await request("/settings/language",200,json("PATCH",{preferredLanguage:"sg"}))).json(),{preferredLanguage:"sg"});
          assert.equal((await (await request("/profile",200)).json()).preferredLanguage,"sg");
          console.log("OK: actual authenticated language preference and cross-origin rejection");

          // A separate session for the same synthetic user. Never reuse an
          // existing browser user's credentials or alter any existing account.
          const otherToken=randomBytes(32).toString("base64url"),otherHash=createHash("sha256").update(otherToken).digest("hex");
          const storedDigest=createHash("sha256").update("phone_otp:v1:"+otherHash).digest("hex");
          const sid=randomUUID(),otherBearer="Bearer "+otherToken;
          await tx.$executeRawUnsafe("RESET ROLE");
          await tx.$executeRaw`INSERT INTO public.auth_sessions(id,"userId","refreshTokenHash","familyId","createdAt","lastUsedAt","expiresAt")
            VALUES(${sid}::uuid,${userId}::uuid,${storedDigest},${sid}::uuid,now(),now(),now()+interval '1 day')`;
          await tx.$executeRawUnsafe("SET LOCAL ROLE kodoro_app");
          await (await request("/profile",200,{headers:{authorization:otherBearer}})).arrayBuffer();

          const png=await sharp({create:{width:32,height:24,channels:3,background:"#ff783e"}}).png().toBuffer();
          const form=new FormData();form.set("photo",new Blob([png],{type:"image/png"}),"qa.png");
          assert.equal((await (await request("/profile/avatar",200,{method:"POST",body:form})).json()).hasAvatar,true);
          await tx.$executeRawUnsafe("RESET ROLE");
          const stored=await tx.$queryRaw`SELECT "avatarKey" AS key FROM public.listener_profiles WHERE "userId"=${userId}::uuid`;
          const key=stored[0]?.key;
          assert.ok(typeof key==="string"&&key.startsWith(userId+"/"),"Expected owned avatar");
          const file=path.join(avatarRoot,key);
          assert.ok((await fsp.stat(file)).isFile());
          const orphan=await app.get(ListenerAvatarStorageService).save(userId,await fsp.readFile(file));
          await tx.$executeRawUnsafe("SET LOCAL ROLE kodoro_app");

          await (await request("/settings/deletion/request",400,json("POST",{confirmed:false}))).arrayBuffer();
          const challenge=await (await request("/settings/deletion/request",202,json("POST",{confirmed:true}))).json();
          assert.deepEqual(Object.keys(challenge).sort(),["challengeId","expiresInSeconds","resendAfterSeconds"]);
          assert.match(deletionCode,/^[0-9]{6}$/);
          await (await request("/settings/deletion/request",429,json("POST",{confirmed:true}))).arrayBuffer();
          await (await request("/settings/deletion/confirm",400,json("POST",
            {confirmed:true,challengeId:q.data.challengeId,code:registrationCode}))).arrayBuffer();
          await (await request("/settings/deletion/confirm",400,json("POST",
            {confirmed:true,challengeId:challenge.challengeId,code:deletionCode},{authorization:otherBearer}))).arrayBuffer();
          const wrong=deletionCode==="000000"?"111111":"000000";
          await (await request("/settings/deletion/confirm",400,json("POST",
            {confirmed:true,challengeId:challenge.challengeId,code:wrong}))).arrayBuffer();
          assert.deepEqual(await (await request("/settings/sessions/revoke-others",200,json("POST",{}))).json(),{revoked:1});
          await (await request("/profile",401,{headers:{authorization:otherBearer}})).arrayBuffer();
          await (await request("/profile",200)).arrayBuffer();
          console.log("OK: separate deletion code, no resend or session substitution, other session revoked");

          const confirm={confirmed:true,challengeId:challenge.challengeId,code:deletionCode};
          const response=await request("/settings/deletion/confirm",200,json("POST",confirm));
          assert.equal(response.headers.get("cache-control"),"no-store");
          assert.deepEqual(await response.json(),{deleted:true,avatarCleanupPending:false});
          for(const p of [file,path.join(avatarRoot,orphan)])await assert.rejects(fsp.stat(p),e=>e?.code==="ENOENT");
          await (await request("/profile",401)).arrayBuffer();
          await (await request("/settings/deletion/confirm",401,json("POST",confirm))).arrayBuffer();
          await tx.$executeRawUnsafe("RESET ROLE");
          const counts=await tx.$queryRaw`SELECT
            (SELECT count(*)::int FROM public.users WHERE id=${userId}::uuid) AS users,
            (SELECT count(*)::int FROM public.listener_profiles WHERE "userId"=${userId}::uuid) AS profiles,
            (SELECT count(*)::int FROM public.auth_phone_identities WHERE "phoneE164"=${phone}) AS phones,
            (SELECT count(*)::int FROM public.auth_sessions WHERE "userId"=${userId}::uuid) AS sessions,
            (SELECT count(*)::int FROM public.auth_consents WHERE "userId"=${userId}::uuid) AS consents,
            (SELECT count(*)::int FROM public.auth_otp_challenges WHERE "phoneE164"=${phone}) AS challenges,
            (SELECT count(*)::int FROM kodoro_auth.listener_deletion_challenges WHERE user_id=${userId}::uuid) AS deletion_challenges`;
          assert.ok(Object.values(counts[0]).every(v=>v===0),"QA account records retained");
          console.log("OK: actual account and avatar files removed, all sessions rejected, replay refused");
        }finally{await app.close();}
        throw rollback;
      },{maxWait:10000,timeout:90000});
      throw new Error("Transaction unexpectedly committed");
    }catch(error){if(error!==rollback&&error?.message!==rollback.message)throw error;}
    const cleanup=await admin.$queryRaw`SELECT
       (SELECT count(*)::int FROM public.users WHERE id=${userId}::uuid) AS users,
       (SELECT count(*)::int FROM public.auth_phone_identities WHERE "phoneE164"=${phone}) AS phones,
       (SELECT count(*)::int FROM public.auth_legal_documents WHERE id IN (${termsId}::uuid,${privacyId}::uuid)) AS docs`;
    assert.ok(Object.values(cleanup[0]).every(v=>v===0),"QA data survived rollback");
    assert.equal((await fsp.readdir(avatarRoot)).length,0,"QA avatar files retained");
    console.log("LOCAL SETTINGS END-TO-END SUCCESS. ROLLBACK. NO EXISTING ACCOUNT DELETED.");
  }finally{
    await admin.$disconnect();
    if(prior===undefined)delete process.env.KODORO_LOCAL_AVATAR_DIR;else process.env.KODORO_LOCAL_AVATAR_DIR=prior;
    await fsp.rm(avatarRoot,{recursive:true,force:true});
  }
}

async function start() {
  setEphemeralKeys();
  const portText = process.env.KODORO_LOCAL_SMS_PORT ?? "4000";
  const port = Number(portText);
  assert.ok(Number.isInteger(port) && port >= 1024 && port <= 65535,"Invalid local port");

  const allowedPhone = process.env.KODORO_LOCAL_SMS_PHONE ?? "+99900000000001";
  assert.ok(/^\+[1-9][0-9]{1,14}$/.test(allowedPhone),"Invalid local test phone");

  // Read the app URL before seeding anything or listening on a port.
  process.env.DATABASE_URL = getLocalUrl("kodoro_app");

  const termsId = "eeeeeeee-eeee-4eee-8eee-eeeeeeee0101";
  const privacyId = "eeeeeeee-eeee-4eee-8eee-eeeeeeee0102";
  const docs = fixtureDocs(termsId,privacyId,"LOCAL-V1");

  const admin = adminClient();
  try {
    await assertIdentity(admin,"kodoro_dev");
    await admin.$transaction(async tx => {
      const others = await tx.$queryRaw`
        SELECT count(*)::int AS count FROM public.auth_legal_documents
        WHERE locale='fr' AND "isActive"=true AND id NOT IN (${termsId}::uuid,${privacyId}::uuid)
      `;
      if (others[0].count > 0) {
        throw new Error("Other active French documents exist. QA documents have not been inserted. Use --check for a rollback test.");
      }
      await insertDocs(tx,docs,true);
    });
  } finally {
    await admin.$disconnect();
  }

  const {createApp} = require("../dist/app");
  const {DatabaseService} = require("../dist/database/database.service");
  const app = await createApp();
  let closing = false;
  let stopAudio = ()=>{};

  async function close() {
    if (closing) return;
    closing = true;
    stopAudio();
    await app.close();
  }

  try {
    const database = app.get(DatabaseService);
    if (!await database.isReady()) throw new Error("Local application database is not ready");
    installSimulator(app,allowedPhone,input => {
      // Intentionally visible in the developer's terminal only for interactive QA.
      // No real provider call, persistent inbox, or OTP in the HTTP response.
      console.log("\n=== SMS SIMULE (TEST LOCAL UNIQUEMENT) ===");
      console.log(input.purpose==="ACCOUNT_DELETION"?"Objet: SUPPRESSION DEFINITIVE DU COMPTE":"Objet: INSCRIPTION / CONNEXION");
      console.log(`Code OTP: ${input.code}`);
      console.log(`Validite restante approximative: ${input.expiresInSeconds}s`);
      console.log("=== NE PAS PARTAGER LE CODE ===\n");
    });
    // Browser development only, exact local frontend origins.
    const webPort = Number(process.env.KODORO_LOCAL_WEB_PORT ?? "3000");

    assert.ok(
      Number.isInteger(webPort) && webPort >= 1024 && webPort <= 65535,
      "Invalid local web port"
    );

    app.enableCors({
      origin:[`http://localhost:${webPort}`,`http://127.0.0.1:${webPort}`],
      methods:["GET","POST","OPTIONS"],allowedHeaders:["Content-Type"]});
    await app.listen(port,"127.0.0.1");
    stopAudio = startLocalOfficialQuality(repo);
    console.log("\n===== SIMULATEUR OTP LOCAL =====");
    console.log(`API: http://127.0.0.1:${port}/api/v1`);
    console.log(`Numero de test autorise: ${allowedPhone}`);
    console.log(`Document QA conditions: ${termsId}`);
    console.log(`Document QA confidentialite: ${privacyId}`);
    console.log("Les comptes crees manuellement restent dans la base locale de developpement.");
    console.log("Les documents QA ne constituent pas de vrais documents legaux.");
    console.log("Aucun SMS reel. Le code apparait uniquement dans ce terminal de test.");
    console.log("Ctrl+C pour arreter.");
    process.once("SIGINT",()=>{void close().catch(()=>{process.exitCode=1;});});
    process.once("SIGTERM",()=>{void close().catch(()=>{process.exitCode=1;});});
  } catch (error) {
    await close();
    throw error;
  }
}

(async()=>{
  if (mode === "--check") return check();
  if (mode === "--check-express") return checkExpress();
  if (mode === "--check-profile") return checkProfile();
  if (mode === "--check-settings") return checkSettings();
  if (mode === "--start") return start();
  throw new Error("Usage: local-otp-simulator.cjs [--check|--check-express|--check-profile|--check-settings|--start]");
})().catch(error => {
  // Do not print request bodies, passwords, OTPs, connection strings, or stacks.
  if (error?.code === "ERR_ASSERTION") {
    console.error("ECHEC:", String(error.message).split("\n")[0]);
  } else {
    const message = typeof error?.message === "string" ? error.message : "";
    const safe = /^(Local |No matching local URL|Several local URLs|Other active French documents|Unexpected local legal fixture|Invalid local port|Invalid local test phone|Usage:)/.test(message);
    if (safe) console.error("ECHEC:",message);
    else {
      const code = typeof error?.code === "string" && /^[A-Z0-9_]{1,32}$/.test(error.code) ? error.code : "UNKNOWN";
      console.error("ECHEC: Local OTP operation failed. Code:",code);
    }
  }
  process.exitCode = 1;
});
