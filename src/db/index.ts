import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Sanitizes DATABASE_URL to ensure special characters in passwords
 * (like '#' or '@') are safely URL-encoded for postgres-js.
 */
function sanitizeDatabaseUrl(url: string): string {
  if (!url) return "";
  const match = url.match(/^(postgres(?:ql)?:\/\/[^:]+:)([^@]+)(@.+)$/);
  if (match) {
    const [, prefix, password, suffix] = match;
    const safePassword = encodeURIComponent(decodeURIComponent(password));
    return `${prefix}${safePassword}${suffix}`;
  }
  return url;
}

const rawConnectionString = process.env.DATABASE_URL || "";
const connectionString =
  sanitizeDatabaseUrl(rawConnectionString) ||
  "postgresql://localhost:5432/postgres";

declare global {
  // eslint-disable-next-line no-var
  var __postgresClient: ReturnType<typeof postgres> | undefined;
  // eslint-disable-next-line no-var
  var __drizzleDb: ReturnType<typeof drizzle<typeof schema>> | undefined;
}

// Disable prefetch as it is not supported for "Transaction" pool mode (pgbouncer)
const client =
  globalThis.__postgresClient ??
  postgres(connectionString, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__postgresClient = client;
}

export const db =
  globalThis.__drizzleDb ??
  drizzle(client, { schema });

if (process.env.NODE_ENV !== "production") {
  globalThis.__drizzleDb = db;
}
