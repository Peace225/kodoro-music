import { Module } from "@nestjs/common";

import { DatabaseService } from "./database.service";

import {
  DatabaseHealthController
} from "./database-health.controller";

@Module({
  providers: [DatabaseService],
  controllers: [DatabaseHealthController],
  exports: [DatabaseService]
})
export class DatabaseModule {}
