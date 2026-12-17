import { CatalogModule } from "./modules/catalog/catalog.module";
import { AuthModule } from "./modules/auth/auth.module";
import { DatabaseModule } from "./database/database.module";
import { Module } from "@nestjs/common";
import { HealthModule } from "./modules/health/health.module";

@Module({
  imports: [
    HealthModule,
    DatabaseModule,
    AuthModule,
    CatalogModule
  ],
})
export class AppModule {}
