import { Logger } from "@nestjs/common";
import { createApp } from "./app";

async function bootstrap() {
  const port = Number(process.env.PORT ?? "4000");

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("Invalid API port");
  }

  const app = await createApp();

  app.enableShutdownHooks();

  await app.listen(port, "127.0.0.1");

  Logger.log(
    `KODORO API: http://127.0.0.1:${port}/api/v1`,
    "Bootstrap"
  );
}

bootstrap().catch((error: unknown) => {
  Logger.error(
    error instanceof Error
      ? error.message
      : "API startup failed",
    "Bootstrap"
  );

  process.exit(1);
});
