import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";

/** Até onde o motor já leu os acontecimentos das tarefas. */
export type FlowCursorRepository = {
  get(): Promise<number>;
  save(sequence: number): Promise<void>;
};

export class SqliteFlowCursorRepository implements FlowCursorRepository {
  private readonly database: SqlDatabase;

  constructor(database: SqlDatabase = appDatabase) {
    this.database = database;
  }

  async get(): Promise<number> {
    const [row] = await this.database.queryAll<{ last_sequence: number }>(
      "SELECT last_sequence FROM flow_cursor WHERE id = 1",
    );
    return row?.last_sequence ?? 0;
  }

  async save(sequence: number): Promise<void> {
    await this.database.run("UPDATE flow_cursor SET last_sequence = ? WHERE id = 1", [sequence]);
  }
}
