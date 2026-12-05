import { AuthModule } from "./modules/auth/auth.module";
import { DatabaseModule } from "./database/database.module";
import { Module } from "@nestjs/common";
import { HealthModule } from "./modules/health/health.module";

@Module({
  imports: [HealthModule, DatabaseModule, AuthModule],
})
export class AppModule {}
