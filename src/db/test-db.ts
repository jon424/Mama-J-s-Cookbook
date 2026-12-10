import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import type { AppDatabase } from "./index";
import { migrate, runnerFromPglite } from "./migrate";
import * as schema from "./schema";

export async function createTestDatabase(): Promise<{ db: AppDatabase; close: () => Promise<void> }> {
  const client = new PGlite();
  await migrate(runnerFromPglite(client));
  return {
    db: drizzle(client, { schema }),
    close: () => client.close(),
  };
}
