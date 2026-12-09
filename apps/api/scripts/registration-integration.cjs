"use strict";

require("reflect-metadata");

const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { NestFactory } = require("@nestjs/core");

const {
  AppModule
} = require("../dist/app.module.js");

const {
  DatabaseService
} = require("../dist/database/database.service.js");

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

const {
  isPermissionDenied
} = require(
  "../dist/database/utils/postgres-error.js"
);

const rollback = new Error("QA_ROLLBACK_EXPECTED");

async function main() {
  const app = await NestFactory.createApplicationContext(
    AppModule,
    { logger: false }
  );

  try {
    const database = app.get(DatabaseService);

    assert.equal(await database.isReady(), true);

    console.log("PASS 01 - Database ready");

    const client = database.getClient();

    const identity = await client.$queryRaw`
      SELECT
        current_database() AS database,
        current_user AS username
    `;

    assert.equal(
      identity[0].database,
      "kodoro_music_dev"
    );

    assert.equal(
      identity[0].username,
      "kodoro_app"
    );

    console.log("PASS 02 - Restricted database account");

    const suffix = randomUUID().replace(/-/g, "");

    const input = {
      accountType: "FAN",
      email: `qa-${suffix}@example.com`,
      username: `qa-${suffix}`,
      displayName: "Kodoro Integration QA",
      countryCode: "CF",
      password: "Kodoro-Integration-QA-2026!",
      acceptedTerms: true
    };

    let completed = false;

    try {
      await client.$transaction(async tx => {
        const service = new RegistrationService(
          { getClient: () => tx },
          app.get(PasswordService),
          app.get(TokenService)
        );

        const result = await service.registerListener(
          input
        );

        assert.match(
          result.userId,
          /^[0-9a-f-]{36}$/i
        );

        console.log("PASS 03 - Real SQL registration");

        assert.match(
          result.verificationToken,
          /^[a-f0-9]{64}$/
        );

        console.log("PASS 04 - Verification token generated");

        assert.notEqual(
          result.verificationToken,
          app.get(TokenService).hash(
            result.verificationToken
          )
        );

        console.log("PASS 05 - Token hashing");

        completed = true;

        throw rollback;

      }, {
        maxWait: 5000,
        timeout: 30000
      });

      throw new Error("Unexpected transaction commit");

    } catch (error) {
      if (error !== rollback) {
        throw error;
      }
    }

    assert.equal(completed, true);

    console.log("PASS 06 - Transaction rolled back");

    let denied = false;

    try {
      await client.$queryRaw`
        SELECT id FROM public.users LIMIT 1
      `;
    } catch (error) {
      if (isPermissionDenied(error)) {
        denied = true;
      } else {
        throw error;
      }
    }

    assert.equal(denied, true);

    console.log("PASS 07 - Direct user access denied");

    console.log(
      "REGISTRATION_REAL_INTEGRATION_7_TESTS_OK"
    );

  } finally {
    await app.close();
  }
}

main().catch(error => {
  console.error(
    "INTEGRATION_FAILED:",
    error.name,
    error.code ?? "",
    error.meta?.code ?? ""
  );

  process.exitCode = 1;
});
