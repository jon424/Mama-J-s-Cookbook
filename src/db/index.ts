import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { migrate, runnerFromPgClient, runnerFromPglite } from "./migrate";

export type AppDatabase = PgliteDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  mamajscookbook?: Promise<AppDatabase>;
};

function isPostgresUrl(url: string): boolean {
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

async function openDatabase(): Promise<AppDatabase> {
  const url = process.env.DATABASE_URL?.trim() ?? "";

  if (isPostgresUrl(url)) {
    const pool = new Pool({ connectionString: url });
    const client = await pool.connect();
    try {
      await migrate(runnerFromPgClient(client));
    } finally {
      client.release();
    }
    // node-postgres and PGlite expose the same Drizzle PostgreSQL API.
    // The cast keeps call sites on one type. Queries stay fully typed.
    return drizzlePg(pool, { schema }) as unknown as AppDatabase;
  }

  const directory = url.startsWith("pglite:")
    ? url.slice("pglite:".length)
    : path.join(process.cwd(), "data", "pglite");
  await mkdir(directory, { recursive: true });
  const client = new PGlite(directory);
  await migrate(runnerFromPglite(client));
  return drizzlePglite(client, { schema });
}

export function getDb(): Promise<AppDatabase> {
  globalForDb.mamajscookbook ??= openDatabase();
  return globalForDb.mamajscookbook;
}
