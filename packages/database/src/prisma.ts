import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

export interface DatabaseClientOptions {
  connectionString: string;
  maxConnections?: number;
  connectionTimeoutMs?: number;
  idleTimeoutMs?: number;
}

export function createPrismaClient(
  options: DatabaseClientOptions
): PrismaClient {
  if (!options.connectionString) {
    throw new Error("Database connection string required");
  }

  const target = new URL(options.connectionString);

  if (
    target.protocol !== "postgresql:" &&
    target.protocol !== "postgres:"
  ) {
    throw new Error("Invalid database protocol");
  }

  const maxConnections = options.maxConnections ?? 5;

  if (
    !Number.isInteger(maxConnections) ||
    maxConnections < 1 ||
    maxConnections > 20
  ) {
    throw new Error("Invalid database pool size");
  }

  const connectionTimeoutMs =
    options.connectionTimeoutMs ?? 5000;

  const idleTimeoutMs =
    options.idleTimeoutMs ?? 30000;

  for (const value of [
    connectionTimeoutMs,
    idleTimeoutMs
  ]) {
    if (
      !Number.isInteger(value) ||
      value < 1
    ) {
      throw new Error("Invalid database timeout");
    }
  }

  const adapter = new PrismaPg({
    connectionString: options.connectionString,
    max: maxConnections,
    connectionTimeoutMillis: connectionTimeoutMs,
    idleTimeoutMillis: idleTimeoutMs
  });

  return new PrismaClient({
    adapter
  });
}

export { PrismaClient };

export { Prisma } from "./generated/prisma/client.js";
