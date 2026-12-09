import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL missing");
  }

  const url = new URL(connectionString);

  if (
    url.hostname !== "127.0.0.1" ||
    url.port !== "5434" ||
    url.pathname !== "/kodoro_music_dev" ||
    url.username !== "kodoro_dev"
  ) {
    throw new Error("Unexpected database target");
  }

  const adapter = new PrismaPg({
    connectionString,
  });

  const prisma = new PrismaClient({
    adapter,
  });

  try {
    const rows = await prisma.$queryRaw<
      Array<{
        database_name: string;
        user_name: string;
        server_version: string;
      }>
    >`
      SELECT
        current_database()::text AS database_name,
        current_user::text AS user_name,
        current_setting('server_version') AS server_version
    `;

    const result = rows[0];

    if (
      result?.database_name !== "kodoro_music_dev" ||
      result?.user_name !== "kodoro_dev"
    ) {
      throw new Error("Database identity mismatch");
    }

    console.table(rows);

    console.log("PRISMA_DATABASE_CONNECTION_OK");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    "PRISMA_CONNECTION_FAILED",
    error instanceof Error ? error.name : "UnknownError"
  );

  process.exitCode = 1;
});
