import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as rawSchema from "../../src/db/schema/index";
import * as dotenv from "dotenv";
import * as path from "path";

// Support both ESM and CJS interop for schema imports
type SchemaType = typeof rawSchema &
  (typeof rawSchema extends { default: infer D } ? D : object);
export const schema = ((rawSchema as { default?: typeof rawSchema }).default ||
  rawSchema) as SchemaType;

// Load environment variables from .env.local or .env in root
dotenv.config({ path: path.resolve(process.cwd(), "../.env.local") });
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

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

const rawUrl = process.env.DATABASE_URL || "";
const connectionString =
  sanitizeDatabaseUrl(rawUrl) || "postgresql://localhost:5432/postgres";

let sqlClient: postgres.Sql | null = null;
let dbInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getImporterDb() {
  if (!sqlClient) {
    sqlClient = postgres(connectionString, {
      prepare: false,
      max: 5,
      idle_timeout: 15,
      connect_timeout: 10,
    });
    dbInstance = drizzle(sqlClient, { schema });
  }
  return dbInstance!;
}

export async function closeImporterDb() {
  if (sqlClient) {
    await sqlClient.end();
    sqlClient = null;
    dbInstance = null;
  }
}

export const db = getImporterDb();
