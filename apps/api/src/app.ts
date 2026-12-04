import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import helmet from "helmet";

import { AppModule } from "./app.module";

export async function createApp() {
  const app = await NestFactory.create(AppModule, {
    abortOnError: false,
  });

  app.use(helmet());

  app.setGlobalPrefix("api/v1");

  return app;
}
