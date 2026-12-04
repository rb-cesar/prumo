import type { SqlDatabase } from "./sql-database";

export type Migration = { name: string; sql: string };

/** Leva um banco à versão mais nova, uma migração por vez. */
export class MigrationRunner {
  private readonly database: SqlDatabase;

  constructor(database: SqlDatabase) {
    this.database = database;
  }

  /**
   * Aplica, em ordem de nome, as migrações que ainda não foram aplicadas.
   * Cada migração roda numa transação: se falhar, nada dela fica no banco.
   */
  async run(migrations: Migration[]): Promise<void> {
    await this.database.runScript(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)",
    );
    const appliedRows = await this.database.queryAll<{ name: string }>(
      "SELECT name FROM schema_migrations",
    );
    const appliedNames = new Set(appliedRows.map((row) => row.name));
    const pendingMigrations = [...migrations]
      .sort((first, second) => first.name.localeCompare(second.name))
      .filter((migration) => !appliedNames.has(migration.name));

    for (const migration of pendingMigrations) await this.apply(migration);
  }

  private async apply(migration: Migration): Promise<void> {
    await this.database.runScript("BEGIN");
    try {
      await this.database.runScript(migration.sql);
      await this.database.run("INSERT INTO schema_migrations (name) VALUES (?)", [migration.name]);
      await this.database.runScript("COMMIT");
    } catch (error) {
      try {
        await this.database.runScript("ROLLBACK");
      } catch {
        // o que importa é o erro original, não a falha ao desfazer
      }
      throw error;
    }
  }
}
