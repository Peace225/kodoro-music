const test = require("node:test");
const assert = require("node:assert/strict");

const {
  PasswordService
} = require(
  "../dist/modules/auth/services/password.service.js"
);

const service = new PasswordService();

const password = "Kodoro-QA-Password-2026!";

test("password hash uses Argon2id", async () => {
  const hash = await service.hash(password);

  assert.ok(hash.startsWith("$argon2id$"));
  assert.notEqual(hash, password);
});

test("correct password is accepted", async () => {
  const hash = await service.hash(password);

  assert.equal(
    await service.verify(password, hash),
    true
  );
});

test("incorrect password is refused", async () => {
  const hash = await service.hash(password);

  assert.equal(
    await service.verify(
      "Incorrect-password-2026!",
      hash
    ),
    false
  );
});

test("identical passwords have different hashes", async () => {
  const first = await service.hash(password);
  const second = await service.hash(password);

  assert.notEqual(first, second);
});

test("short password is refused", async () => {
  await assert.rejects(
    () => service.hash("123456")
  );
});

test("oversized password is refused", async () => {
  await assert.rejects(
    () => service.hash("a".repeat(257))
  );
});

test("invalid stored hash is refused", async () => {
  assert.equal(
    await service.verify(
      password,
      "invalid-hash"
    ),
    false
  );
});

test("current hash does not need rehashing", async () => {
  const hash = await service.hash(password);

  assert.equal(
    service.needsRehash(hash),
    false
  );
});
