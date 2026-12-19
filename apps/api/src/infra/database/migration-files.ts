import { readdir, readFile } from "node:fs/promises";
import type { Migration } from "./migration-runner.ts";

const migrationsFolder = new URL("../../../migrations/", import.meta.url);

/** Os arquivos `.sql` de `apps/api/migrations/`. */
export async function readMigrationFiles(): Promise<Migration[]> {
  const files = (await readdir(migrationsFolder)).filter((name) => name.endsWith(".sql"));
  return Promise.all(
    files.map(async (name) => ({
      name,
      sql: await readFile(new URL(name, migrationsFolder), "utf8"),
    })),
  );
}
