import { randomUUID } from "node:crypto";
import { connectDatabase, type Database } from "../infra/database/database.ts";
import { readMigrationFiles } from "../infra/database/migration-files.ts";
import { MigrationRunner } from "../infra/database/migration-runner.ts";

const serverUrl = process.env.TEST_DATABASE_URL ?? "postgres://prumo:prumo@127.0.0.1:54330/prumo";

export type TestDatabase = { database: Database; drop(): Promise<void> };

/** Banco temporário para o teste. drop() apaga. */
export async function createEmptyDatabase(): Promise<TestDatabase> {
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const server = connectDatabase(serverUrl);
  try {
    await server`CREATE DATABASE ${server(name)}`;
  } catch (error) {
    await server.end();
    throw new Error("O Postgres dos testes não respondeu. Ligue o Docker e rode: pnpm api:db", {
      cause: error,
    });
  }

  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  const database = connectDatabase(url.href);
  return {
    database,
    async drop() {
      await database.end();
      await server`DROP DATABASE ${server(name)}`;
      await server.end();
    },
  };
}

export async function createTestDatabase(): Promise<TestDatabase> {
  const testDatabase = await createEmptyDatabase();
  await new MigrationRunner(testDatabase.database).run(await readMigrationFiles());
  return testDatabase;
}
