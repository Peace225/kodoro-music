import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const databaseUrl = env("DATABASE_URL");
const target = new URL(databaseUrl);

if (
  target.protocol !== "postgresql:" ||
  target.hostname !== "127.0.0.1" ||
  target.port !== "5434" ||
  target.pathname !== "/kodoro_music_dev" ||
  target.username !== "kodoro_dev" ||
  target.search !== "?schema=public" ||
  target.hash !== ""
) {
  throw new Error(
    "Migration refused: unexpected database target"
  );
}

export default defineConfig({
  schema: "prisma/schema.prisma",

  migrations: {
    path: "prisma/migrations",
  },

  datasource: {
    url: databaseUrl,
  },
});
