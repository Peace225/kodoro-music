import {
  Controller,
  Get,
  ServiceUnavailableException
} from "@nestjs/common";

import { DatabaseService } from "./database.service";

@Controller("health")
export class DatabaseHealthController {
  constructor(
    private readonly database: DatabaseService
  ) {}

  @Get("ready")
  async readiness() {
    const ready = await this.database.isReady();

    if (!ready) {
      throw new ServiceUnavailableException({
        status: "unavailable",
        database: "disconnected"
      });
    }

    return {
      status: "ready",
      service: "kodoro-api",
      database: "connected"
    };
  }
}
