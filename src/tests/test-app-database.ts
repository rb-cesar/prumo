import type { SqlCommand, SqlDatabase, SqlValue } from "@/infra/database/sql-database";
import { TestDatabase } from "./test-database";

/**
 * Nos testes, fica no lugar do banco do app (ver `setup.ts`): um SQLite em memória, com as migrações,
 * recriado a cada teste.
 */
export class TestAppDatabase implements SqlDatabase {
  private opened: Promise<TestDatabase> | null = null;

  reset(): void {
    this.opened = null;
  }

  open(): Promise<TestDatabase> {
    this.opened ??= TestDatabase.create();
    return this.opened;
  }

  async runScript(sql: string): Promise<void> {
    await (await this.open()).runScript(sql);
  }

  async run(sql: string, parameters?: SqlValue[]): Promise<void> {
    await (await this.open()).run(sql, parameters);
  }

  async runAll(commands: readonly SqlCommand[]): Promise<void> {
    await (await this.open()).runAll(commands);
  }

  async queryAll<Row>(sql: string, parameters?: SqlValue[]): Promise<Row[]> {
    return (await this.open()).queryAll<Row>(sql, parameters);
  }
}

export const testAppDatabase = new TestAppDatabase();
