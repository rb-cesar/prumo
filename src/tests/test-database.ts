import { DatabaseSync } from "node:sqlite";
import { bundledMigrations } from "@/infra/database/bundled-migrations";
import { type Migration, MigrationRunner } from "@/infra/database/migration-runner";
import type { SqlDatabase, SqlValue } from "@/infra/database/sql-database";

/** SQLite real, em memória, com as mesmas migrações do app. Só para testes. */
export class TestDatabase implements SqlDatabase {
  private readonly memory = new DatabaseSync(":memory:");

  private constructor() {}

  static async create(migrations: Migration[] = bundledMigrations): Promise<TestDatabase> {
    const database = new TestDatabase();
    await new MigrationRunner(database).run(migrations);
    return database;
  }

  async runScript(sql: string): Promise<void> {
    this.memory.exec(sql);
  }

  async run(sql: string, parameters: SqlValue[] = []): Promise<void> {
    this.memory.prepare(sql).run(...parameters);
  }

  async queryAll<Row>(sql: string, parameters: SqlValue[] = []): Promise<Row[]> {
    return this.memory.prepare(sql).all(...parameters) as Row[];
  }
}
