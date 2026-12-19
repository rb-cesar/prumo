import type { Database } from "./database.ts";

export type Migration = { name: string; sql: string };

/** Leva o banco à versão mais nova, uma migração por vez. */
export class MigrationRunner {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  /**
   * Aplica, em ordem de nome, as migrações que faltam, e devolve os nomes delas. Cada uma roda numa
   * transação: se falhar, nada dela fica no banco.
   */
  async run(migrations: readonly Migration[]): Promise<string[]> {
    await this.database`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `;
    await this.database`ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY`;

    const appliedRows = await this.database<{ name: string }[]>`SELECT name FROM schema_migrations`;
    const appliedNames = new Set(appliedRows.map((row) => row.name));
    const pending = migrations
      .filter((migration) => !appliedNames.has(migration.name))
      .sort((first, second) => first.name.localeCompare(second.name));

    for (const migration of pending) await this.apply(migration);
    return pending.map((migration) => migration.name);
  }

  private async apply({ name, sql }: Migration): Promise<void> {
    await this.database.begin(async (transaction) => {
      await transaction.unsafe(sql);
      await transaction`INSERT INTO schema_migrations (name) VALUES (${name})`;
    });
  }
}
