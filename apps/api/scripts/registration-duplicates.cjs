"use strict";

require("reflect-metadata");

const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { NestFactory } = require("@nestjs/core");

const { AppModule } =
  require("../dist/app.module.js");

const { DatabaseService } =
  require("../dist/database/database.service.js");

const { RegistrationService } =
  require("../dist/modules/auth/services/registration.service.js");

const { PasswordService } =
  require("../dist/modules/auth/services/password.service.js");

const { TokenService } =
  require("../dist/modules/auth/services/token.service.js");

const rollback = new Error("QA_ROLLBACK_EXPECTED");

async function main() {
  const app = await NestFactory.createApplicationContext(
    AppModule,
    { logger: false, abortOnError: false }
  );

  try {
    const database = app.get(DatabaseService);

    assert.equal(await database.isReady(), true);

    const client = database.getClient();

    const identity = await client.$queryRaw`
      SELECT current_database() AS database,
             current_user AS username
    `;

    assert.equal(identity[0].database, "kodoro_music_dev");
    assert.equal(identity[0].username, "kodoro_app");

    console.log("DATABASE_SAFETY_GUARD_OK");

    async function testDuplicate(field) {
      const suffix = randomUUID().replace(/-/g, "");

      const input = {
        accountType: "FAN",
        email: `qa-${suffix}@example.com`,
        username: `qa-${suffix}`,
        displayName: "Kodoro Duplicate QA",
        countryCode: "CF",
        password: "Kodoro-Duplicate-QA-2026!",
        acceptedTerms: true
      };

      const duplicate = {
        ...input,
        email: field === "username"
          ? `dup-${suffix}@example.com`
          : input.email,
        username: field === "email"
          ? `dup-${suffix}`
          : input.username
      };

      let confirmed = false;

      try {
        await client.$transaction(async tx => {
          const service = new RegistrationService(
            { getClient: () => tx },
            app.get(PasswordService),
            app.get(TokenService)
          );

          const first =
            await service.registerListener(input);

          assert.ok(first.userId);

          await assert.rejects(
            () => service.registerListener(duplicate),
            error => {
              assert.equal(typeof error.getStatus, "function");

              const status = error.getStatus();

              console.log(
                `DUPLICATE_${field.toUpperCase()}_STATUS:`,
                status
              );

              assert.equal(status, 409);

              return true;
            }
          );

          confirmed = true;

          throw rollback;

        }, {
          maxWait: 5000,
          timeout: 30000
        });

        throw new Error("UNEXPECTED_TRANSACTION_COMMIT");

      } catch (error) {
        if (error !== rollback) {
          throw error;
        }
      }

      assert.equal(confirmed, true);

      console.log(`PASS - Duplicate ${field} refused`);
      console.log("ROLLBACK_CONFIRMED");
    }

    await testDuplicate("email");
    await testDuplicate("username");

    console.log("REAL_DUPLICATE_2_TESTS_OK");

  } finally {
    await app.close();
  }
}

main().catch(error => {
  console.error(
    "DUPLICATE_TEST_FAILED:",
    error.name,
    error.code ?? ""
  );

  process.exitCode = 1;
});
