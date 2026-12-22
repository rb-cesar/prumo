import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
} from "@capacitor-community/sqlite";
import type { SqlCommand, SqlDatabase, SqlValue } from "./sql-database";

const DATABASE_NAME = "prumo";

/** O SQLite nativo do aparelho. */
export class NativeDatabase implements SqlDatabase {
  private readonly connection: SQLiteDBConnection;

  private constructor(connection: SQLiteDBConnection) {
    this.connection = connection;
  }

  static async open(): Promise<NativeDatabase> {
    const sqlite = new SQLiteConnection(CapacitorSQLite);
    const connection = await sqlite.createConnection(
      DATABASE_NAME,
      false,
      "no-encryption",
      1,
      false,
    );
    await connection.open();
    return new NativeDatabase(connection);
  }

  // `false` no argumento de transação: o executor de migrações abre e fecha as suas próprias.
  async runScript(sql: string): Promise<void> {
    await this.connection.execute(sql, false);
  }

  async run(sql: string, parameters: SqlValue[] = []): Promise<void> {
    await this.connection.run(sql, parameters, false);
  }

  async runAll(commands: readonly SqlCommand[]): Promise<void> {
    if (commands.length === 0) return;
    const set = commands.map(({ sql, parameters }) => ({ statement: sql, values: parameters }));
    await this.connection.executeSet(set, true);
  }

  async queryAll<Row>(sql: string, parameters: SqlValue[] = []): Promise<Row[]> {
    const result = await this.connection.query(sql, parameters);
    return (result.values ?? []) as Row[];
  }
}
