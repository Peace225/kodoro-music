const test = require("node:test");
const assert = require("node:assert/strict");

const {
  TokenService
} = require(
  "../dist/modules/auth/services/token.service.js"
);

const service = new TokenService();

test("verification token has 256 bits", () => {
  const result = service.generate();

  assert.match(result.token, /^[a-f0-9]{64}$/);
});

test("token hash uses SHA256", () => {
  assert.equal(
    service.hash("abc"),
    "ba7816bf8f01cfea414140de5dae2223" +
    "b00361a396177a9cb410ff61f20015ad"
  );
});

test("generated token and hash differ", () => {
  const result = service.generate();

  assert.notEqual(result.token, result.hash);
});

test("generated tokens are unique", () => {
  const tokens = new Set();

  for (let i = 0; i < 100; i++) {
    tokens.add(service.generate().token);
  }

  assert.equal(tokens.size, 100);
});

test("token hash is reproducible", () => {
  const result = service.generate();

  assert.equal(
    service.hash(result.token),
    result.hash
  );
});
