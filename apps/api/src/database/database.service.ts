import {
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException
} from "@nestjs/common";

import {
  createPrismaClient,
  PrismaClient
} from "@kodoro/database/prisma";

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private client?: PrismaClient;

  getClient(): PrismaClient {
    if (this.client) {
      return this.client;
    }

    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new ServiceUnavailableException(
        "Database unavailable"
      );
    }

    let target: URL;

    try {
      target = new URL(connectionString);
    } catch {
      throw new ServiceUnavailableException(
        "Database configuration invalid"
      );
    }

    // Local development guard.
    if (
      target.protocol !== "postgresql:" ||
      target.hostname !== "127.0.0.1" ||
      target.port !== "5434" ||
      target.pathname !== "/kodoro_music_dev" ||
      target.username !== "kodoro_app" ||
      target.search !== "?schema=public" ||
      target.hash !== ""
    ) {
      throw new ServiceUnavailableException(
        "Unexpected database configuration"
      );
    }

    this.client = createPrismaClient({
      connectionString,
      maxConnections: 5,
      connectionTimeoutMs: 5000,
      idleTimeoutMs: 30000
    });

    return this.client;
  }

  async isReady(): Promise<boolean> {
    try {
      const db = this.getClient();

      const identity = await db.$queryRaw<
        Array<{
          database: string;
          username: string;
        }>
      >`
        SELECT
          current_database() AS database,
          current_user AS username
      `;

      return (
        identity.length === 1 &&
        identity[0].database === "kodoro_music_dev" &&
        identity[0].username === "kodoro_app"
      );
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.$disconnect();
      this.client = undefined;
    }
  }
}
