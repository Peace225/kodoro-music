require("reflect-metadata");
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes, randomUUID, createHash } = require("node:crypto");
const { OtpCryptoService } = require("../dist/modules/auth/services/otp-crypto.service");
const { RegistrationOtpService } = require("../dist/modules/auth/services/registration-otp.service");
const { PhoneRegistrationService } = require("../dist/modules/auth/services/phone-registration.service");
const { DisabledSmsDeliveryService } = require("../dist/modules/auth/services/sms-delivery.service");

const envNames = ["KODORO_OTP_HMAC_KEY","KODORO_OTP_RATE_HMAC_KEY","KODORO_OTP_HMAC_KEY_VERSION"];
const originalEnv = new Map(envNames.map(name => [name, process.env[name]]));
test.before(() => {
  process.env.KODORO_OTP_HMAC_KEY = randomBytes(32).toString("hex");
  process.env.KODORO_OTP_RATE_HMAC_KEY = randomBytes(32).toString("hex");
  process.env.KODORO_OTP_HMAC_KEY_VERSION = "1";
});
test.after(() => {
  for (const [name, value] of originalEnv) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const crypto = new OtpCryptoService();
const phone = "+99900000000001";
const hasStatus = status => error => error?.getStatus?.() === status;

function mockDb(responses) {
  const calls = [];
  return {
    calls,
    getClient() {
      return {
        async $queryRaw(strings, ...values) {
          calls.push({ sql: strings.join("?"), values });
          if (!responses.length) throw new Error("Unexpected extra query");
          const next = responses.shift();
          if (next?.throw) throw next.throw;
          return next;
        }
      };
    }
  };
}

function mockSms(fail = false) {
  return {
    calls: [],
    isConfigured() { return true; },
    async sendRegistrationCode(input) {
      this.calls.push(input);
      if (fail) throw new Error("QA delivery failure");
      return { reference: "qa-message" };
    }
  };
}

test("OTP cryptographic generation, challenge-bound HMAC and rate key separation", () => {
  const first = crypto.createChallenge();
  assert.match(first.code, /^[0-9]{6}$/);
  assert.match(first.codeHash, /^[a-f0-9]{64}$/);
  assert.equal(crypto.hashCode(first.challengeId, first.code).codeHash, first.codeHash);
  assert.notEqual(crypto.hashCode(randomUUID(), first.code).codeHash, first.codeHash);
  assert.notEqual(crypto.hashDevice("127.0.0.1"), crypto.hashIp("127.0.0.1"));
  assert.equal(crypto.hashIp("127.0.0.1"), crypto.hashIp("::ffff:127.0.0.1"));
});

test("registration grant has 256 bits and only digest is stored", () => {
  const grant = crypto.generateGrant();
  assert.equal(Buffer.from(grant.token, "base64url").length, 32);
  assert.equal(grant.hash, createHash("sha256").update(grant.token).digest("hex"));
});

test("missing secret fails closed", () => {
  const previous = process.env.KODORO_OTP_HMAC_KEY;
  try {
    delete process.env.KODORO_OTP_HMAC_KEY;
    assert.throws(() => crypto.createChallenge(), hasStatus(503));
  } finally { process.env.KODORO_OTP_HMAC_KEY = previous; }
});

test("default disabled provider refuses before touching database", async () => {
  const db = mockDb([]);
  const otp = new RegistrationOtpService(db, crypto, new DisabledSmsDeliveryService());
  await assert.rejects(otp.request({ phoneE164: phone }, "127.0.0.1"), hasStatus(503));
  assert.equal(db.calls.length, 0);
});

test("issuance stores HMAC, sends OTP only to provider, never to HTTP response", async () => {
  const db = mockDb([[{state:"PENDING"}],[{state:"SENT"}]]);
  const sms = mockSms();
  const otp = new RegistrationOtpService(db, crypto, sms);
  const result = await otp.request({phoneE164:phone, deviceId:"qa-device-0001"},"127.0.0.1");
  assert.equal(sms.calls.length,1);
  assert.equal(sms.calls[0].phoneE164,phone);
  assert.equal(db.calls[0].values[2],crypto.hashCode(result.challengeId,sms.calls[0].code).codeHash);
  assert.equal(db.calls[0].values.includes(sms.calls[0].code),false);
  assert.equal(db.calls[0].values.includes("127.0.0.1"),false);
  assert.equal(db.calls[0].values.includes("qa-device-0001"),false);
  assert.equal(Object.hasOwn(result,"code"),false);
  assert.deepEqual(db.calls[1].values,[result.challengeId,true,"qa-message"]);
  assert.ok(result.expiresInSeconds <= 300);
});

test("malformed requests and injected properties refused", async () => {
  const db = mockDb([]);
  const otp = new RegistrationOtpService(db,crypto,mockSms());
  await assert.rejects(otp.request({phoneE164:"1234"},"127.0.0.1"),hasStatus(400));
  await assert.rejects(otp.request({phoneE164:phone,role:"ADMIN"},"127.0.0.1"),hasStatus(400));
  await assert.rejects(otp.request({phoneE164:phone,deviceId:null},"127.0.0.1"),hasStatus(400));
  await assert.rejects(otp.verify({challengeId:randomUUID(),code:"abc123"}),hasStatus(400));
  assert.equal(db.calls.length,0);
});

test("database throttle prevents SMS delivery", async () => {
  const db = mockDb([[{state:"THROTTLED"}]]);
  const sms = mockSms();
  const otp = new RegistrationOtpService(db,crypto,sms);
  await assert.rejects(otp.request({phoneE164:phone},"127.0.0.1"),hasStatus(429));
  assert.equal(sms.calls.length,0);
});

test("failed SMS is marked failed without exposing the transport error", async () => {
  const db = mockDb([[{state:"PENDING"}],[{state:"DELIVERY_FAILED"}]]);
  const otp = new RegistrationOtpService(db,crypto,mockSms(true));
  await assert.rejects(otp.request({phoneE164:phone},"127.0.0.1"),hasStatus(503));
  assert.equal(db.calls[1].values[1],false);
});

test("verification returns opaque grant only after VERIFIED", async () => {
  const db = mockDb([[{state:"VERIFIED"}]]);
  const otp = new RegistrationOtpService(db,crypto,mockSms());
  const challengeId = randomUUID();
  const result = await otp.verify({challengeId,code:"000001"});
  assert.equal(db.calls[0].values[1],crypto.hashCode(challengeId,"000001").codeHash);
  assert.equal(db.calls[0].values[3],crypto.hashGrant(result.registrationGrant));
  assert.equal(db.calls[0].values.includes(result.registrationGrant),false);
});

test("verification invalid, expired, locked and database outage mapped safely", async () => {
  for (const [state,status] of [["INVALID",400],["EXPIRED",400],["LOCKED",429]]) {
    const otp = new RegistrationOtpService(mockDb([[{state}]]),crypto,mockSms());
    await assert.rejects(otp.verify({challengeId:randomUUID(),code:"123456"}),hasStatus(status));
  }
  const otp = new RegistrationOtpService(mockDb([{throw:new Error("database detail")}]),crypto,mockSms());
  await assert.rejects(otp.verify({challengeId:randomUUID(),code:"123456"}),hasStatus(503));
});

function registrationInput() {
  return {
    accountType:"FAN",registrationGrant:crypto.generateGrant().token,
    username:"  QA_PHONE  ",displayName:" QA Listener ",countryCode:"CF",
    password:"QA-password-123456",termsDocumentId:randomUUID(),privacyDocumentId:randomUUID(),
    acceptedTerms:true,acceptedPrivacy:true
  };
}
function mockPasswords() {
  return {
    validatePassword() {},
    async hash() { return "$argon2id$qa-test-fixture"; }
  };
}

test("phone registration hashes grant and password, binds consent documents", async () => {
  const userId = randomUUID();
  const db = mockDb([[{user_id:userId}]]);
  const service = new PhoneRegistrationService(db,mockPasswords(),crypto,mockSms());
  const input = registrationInput();
  assert.deepEqual(await service.registerListener(input),{userId});
  const call = db.calls[0];
  assert.match(call.sql,/register_listener_by_phone/);
  assert.deepEqual(call.values,[
    crypto.hashGrant(input.registrationGrant),"qa_phone","QA Listener","CF",
    "$argon2id$qa-test-fixture",input.termsDocumentId,input.privacyDocumentId
  ]);
  assert.equal(call.values.includes(input.registrationGrant),false);
  assert.equal(call.values.includes(input.password),false);
});

test("phone registration rejects privileged roles, injected phone/email and missing consent", async () => {
  const db = mockDb([]);
  const service = new PhoneRegistrationService(db,mockPasswords(),crypto,mockSms());
  for (const patch of [
    {accountType:"ADMIN"}, {phoneE164:phone}, {email:"qa@example.test"}, {acceptedPrivacy:false},
    {acceptedTerms:false}, {role:"SUPER_ADMIN"}, {countryCode:"XX"}
  ]) {
    await assert.rejects(service.registerListener({...registrationInput(),...patch}),hasStatus(400));
  }
  assert.equal(db.calls.length,0);
});

test("phone registration maps invalid grant, duplicate and database outage", async () => {
  for (const [error,status] of [
    [{code:"P2010",meta:{code:"22023"}},400],
    [{code:"P2002"},409],
    [new Error("database details"),503]
  ]) {
    const service = new PhoneRegistrationService(mockDb([{throw:error}]),mockPasswords(),crypto,mockSms());
    await assert.rejects(service.registerListener(registrationInput()),hasStatus(status));
  }
});

test("HTTP phone OTP routes remain closed until a real provider is configured", async () => {
  const { createApp } = require("../dist/app");
  const app = await createApp();
  try {
    await app.listen(0,"127.0.0.1");
    const server = app.getHttpServer();
    const address = server.address();
    const base = `http://127.0.0.1:${address.port}/api/v1/auth/registration`;
    const bodies = [
      ["otp/request",{phoneE164:phone}],
      ["otp/verify",{challengeId:randomUUID(),code:"123456"}],
      ["phone",registrationInput()]
    ];
    for (const [path,body] of bodies) {
      const response = await fetch(`${base}/${path}`,{
        method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)
      });
      assert.equal(response.status,503);
    }
  } finally { await app.close(); }
});
