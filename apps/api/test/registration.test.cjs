const test = require("node:test");
const assert = require("node:assert/strict");
const argon2 = require("argon2");

const {
  RegistrationService
} = require(
  "../dist/modules/auth/services/registration.service.js"
);

const {
  PasswordService
} = require(
  "../dist/modules/auth/services/password.service.js"
);

const {
  TokenService
} = require(
  "../dist/modules/auth/services/token.service.js"
);

const validInput = {
  accountType: "FAN",
  email: "listener@example.com",
  username: "listener-qa",
  displayName: "Kodoro QA",
  countryCode: "CF",
  password: "Kodoro-QA-2026!",
  acceptedTerms: true
};

const fakeUserId =
  "00000000-0000-4000-8000-000000000001";

function createService(handler) {
  const calls = [];

  const database = {
    getClient() {
      return {
        async $queryRaw(query, ...parameters) {
          calls.push({ query, parameters });

          if (handler) {
            return handler(query, parameters);
          }

          return [{ user_id: fakeUserId }];
        }
      };
    }
  };

  return {
    service: new RegistrationService(
      database,
      new PasswordService(),
      new TokenService()
    ),
    calls
  };
}

test("valid listener registration", async () => {
  const { service, calls } = createService();

  const result = await service.registerListener(
    validInput
  );

  assert.equal(calls.length, 1);
  assert.equal(result.userId, fakeUserId);

  assert.match(
    result.verificationToken,
    /^[a-f0-9]{64}$/
  );
});

test("password and token are hashed before SQL", async () => {
  const { service, calls } = createService();

  const result = await service.registerListener(
    validInput
  );

  const parameters = calls[0].parameters;

  assert.equal(parameters.length, 7);

  assert.equal(
    await argon2.verify(
      parameters[4],
      validInput.password
    ),
    true
  );

  assert.equal(
    parameters[5],
    new TokenService().hash(
      result.verificationToken
    )
  );

  assert.ok(
    !parameters.includes(validInput.password)
  );

  assert.ok(
    !parameters.includes(result.verificationToken)
  );
});

const invalidCases = [
  ["administrator", { accountType: "ADMIN" }],
  ["super administrator", { accountType: "SUPER_ADMIN" }],
  ["injected role", { role: "ADMIN" }],
  ["invalid email", { email: "incorrect" }],
  ["invalid username", { username: "INVALID NAME" }],
  ["invalid country", { countryCode: "ZZ" }],
  ["short password", { password: "123456" }],
  ["unaccepted terms", { acceptedTerms: false }],
  ["empty name", { displayName: " " }],
  ["injected status", { status: "ACTIVE" }]
];

for (const [name, changes] of invalidCases) {
  test(`registration refuses ${name}`, async () => {
    const { service, calls } = createService();

    await assert.rejects(
      () => service.registerListener({
        ...validInput,
        ...changes
      }),
      error => error.getStatus() === 400
    );

    assert.equal(calls.length, 0);
  });
}

test("duplicate registration returns HTTP 409", async () => {
  const { service } = createService(() => {
    throw {
      code: "P2010",
      meta: { code: "23505" }
    };
  });

  await assert.rejects(
    () => service.registerListener(validInput),
    error => error.getStatus() === 409
  );
});

test("database failure returns HTTP 503", async () => {
  const { service } = createService(() => {
    throw new Error("Database unavailable");
  });

  await assert.rejects(
    () => service.registerListener(validInput),
    error => error.getStatus() === 503
  );
});

test("registration recovers after database failure", async () => {
  let failed = false;

  const { service } = createService(() => {
    if (!failed) {
      failed = true;
      throw new Error("Temporary database failure");
    }

    return [{ user_id: fakeUserId }];
  });

  await assert.rejects(
    () => service.registerListener(validInput),
    error => error.getStatus() === 503
  );

  const result = await service.registerListener(
    validInput
  );

  assert.equal(result.userId, fakeUserId);
});

test("registration concurrency is limited to two", async () => {
  let release;

  const gate = new Promise(resolve => {
    release = resolve;
  });

  const { service } = createService(async () => {
    await gate;

    return [{ user_id: fakeUserId }];
  });

  const first = service.registerListener(validInput);

  const second = service.registerListener({
    ...validInput,
    username: "listener-second",
    email: "second@example.com"
  });

  try {
    await assert.rejects(
      () => service.registerListener({
        ...validInput,
        username: "listener-third",
        email: "third@example.com"
      }),
      error => error.getStatus() === 429
    );
  } finally {
    release();
    await Promise.allSettled([first, second]);
  }
});

test("registration normalizes email and username", async () => {
  const { service, calls } = createService();

  await service.registerListener({
    ...validInput,
    email: "  LISTENER@EXAMPLE.COM  ",
    username: "  LISTENER-QA  ",
    displayName: "  Kodoro QA  "
  });

  assert.equal(
    calls[0].parameters[0],
    "listener@example.com"
  );

  assert.equal(
    calls[0].parameters[1],
    "listener-qa"
  );

  assert.equal(
    calls[0].parameters[2],
    "Kodoro QA"
  );
});
