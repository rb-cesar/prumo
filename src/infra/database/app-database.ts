import { bundledMigrations } from "./bundled-migrations";
import { openDeviceDatabase } from "./device-database";
import { MigrationRunner } from "./migration-runner";
import type { SqlCommand, SqlDatabase, SqlValue } from "./sql-database";

/**
 * O banco do app, um só: abre e roda as migrações no primeiro uso. Precisa ser um só porque o banco do
 * navegador fica na memória e é regravado inteiro; dois abertos gravariam um por cima do outro.
 */
export class AppDatabase implements SqlDatabase {
  private opened: Promise<SqlDatabase> | null = null;

  /** Quem precisa saber se o banco abriu (o `main.tsx`) chama antes de desenhar o app. */
  open(): Promise<SqlDatabase> {
    this.opened ??= this.openAndMigrate();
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

  private async openAndMigrate(): Promise<SqlDatabase> {
    const database = await openDeviceDatabase();
    await new MigrationRunner(database).run(bundledMigrations);
    return database;
  }
}

export const appDatabase = new AppDatabase();
