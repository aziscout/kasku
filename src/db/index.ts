import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type KaskuDb = PostgresJsDatabase<typeof schema>;

declare global {
  var __kaskuSql: ReturnType<typeof postgres> | undefined;
  var __kaskuDb: KaskuDb | undefined;
}

export function isPostgresConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && (url.startsWith("postgres://") || url.startsWith("postgresql://")));
}

export function getDbMode(): "postgres" | "local" | "unconfigured" {
  if (isPostgresConfigured()) return "postgres";
  if (process.env.NODE_ENV !== "production") return "local";
  return "unconfigured";
}

export function getDb(): KaskuDb {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL belum dikonfigurasi. Hubungkan Neon atau Supabase PostgreSQL di Vercel Environment Variables."
    );
  }

  if (!globalThis.__kaskuSql) {
    globalThis.__kaskuSql = postgres(connectionString, {
      prepare: false,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }

  if (!globalThis.__kaskuDb) {
    globalThis.__kaskuDb = drizzle(globalThis.__kaskuSql, { schema });
  }

  return globalThis.__kaskuDb;
}
