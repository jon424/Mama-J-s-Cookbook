import { readFileSync } from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";

const MIGRATIONS = [
  "0001_init.sql",
  "0002_families.sql",
  "0003_password_resets.sql",
  "0004_recipe_details.sql",
  "0005_images.sql",
] as const;

export type SqlRunner = {
  query: (sql: string, params?: readonly unknown[]) => Promise<{ rows: readonly unknown[] }>;
  exec: (sql: string) => Promise<void>;
};

export function runnerFromPglite(client: PGlite): SqlRunner {
  return {
    async query(sql, params) {
      const result = await client.query(sql, params as never[] | undefined);
      return { rows: result.rows };
    },
    async exec(sql) {
      await client.exec(sql);
    },
  };
}

export function runnerFromPgClient(client: PoolClient): SqlRunner {
  return {
    async query(sql, params) {
      const result = await client.query(sql, params as never[] | undefined);
      return { rows: result.rows };
    },
    async exec(sql) {
      await client.query(sql);
    },
  };
}

export async function migrate(runner: SqlRunner): Promise<void> {
  await runner.exec(`
    create table if not exists schema_migrations (
      id text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  for (const file of MIGRATIONS) {
    const existing = await runner.query("select id from schema_migrations where id = $1", [file]);
    if (existing.rows.length > 0) continue;

    const sql = readFileSync(path.join(process.cwd(), "src", "db", "sql", file), "utf8");
    await runner.exec("begin");
    try {
      await runner.exec(sql);
      await runner.query("insert into schema_migrations (id) values ($1)", [file]);
      await runner.exec("commit");
    } catch (error) {
      try {
        await runner.exec("rollback");
      } catch {
        // The transaction is already aborted.
      }
      throw error;
    }
  }
}
