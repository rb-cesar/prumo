import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { type CycleClosing, cycleClosingRowSchema } from "../schemas/cycle-closing.schema";

/** A ponte entre o app e os fechamentos dos ciclos. */
export type CycleClosingRepository = {
  list(): Promise<CycleClosing[]>;
  /** Anota os fechamentos que ainda não existem; nunca sobrescreve um que já está anotado. */
  record(closings: readonly CycleClosing[]): Promise<void>;
};

export class SqliteCycleClosingRepository implements CycleClosingRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  async list(): Promise<CycleClosing[]> {
    const rows = await this.database.queryAll<unknown>(
      "SELECT cycle_start, planned_count FROM cycle_closings ORDER BY cycle_start",
    );
    return rows.map((row) => cycleClosingRowSchema.parse(row));
  }

  async record(closings: readonly CycleClosing[]): Promise<void> {
    for (const closing of closings) {
      await this.database.run(
        `INSERT OR IGNORE INTO cycle_closings (cycle_start, planned_count, updated_at)
         VALUES (?, ?, ?)`,
        [closing.cycleStart, closing.plannedCount, this.clock.now().toISOString()],
      );
    }
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryCycleClosingRepository implements CycleClosingRepository {
  private readonly closingsByStart: Map<string, CycleClosing>;

  constructor(seed: readonly CycleClosing[] = []) {
    this.closingsByStart = new Map(seed.map((closing) => [closing.cycleStart, closing]));
  }

  async list(): Promise<CycleClosing[]> {
    return [...this.closingsByStart.values()];
  }

  async record(closings: readonly CycleClosing[]): Promise<void> {
    for (const closing of closings) {
      if (!this.closingsByStart.has(closing.cycleStart)) {
        this.closingsByStart.set(closing.cycleStart, closing);
      }
    }
  }
}
