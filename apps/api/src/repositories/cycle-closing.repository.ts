import type { CycleClosing } from "@prumo/shared/schemas/cycle.schema";
import type { Database } from "../infra/database/database.ts";
import type { CycleClosingMapper } from "../mappers/cycle-closing.mapper.ts";
import type { CycleClosingModel } from "../models/cycle-closing.model.ts";

/** A ponte com os fechamentos dos ciclos. */
export type CycleClosingRepository = {
  /** Do ciclo mais antigo ao mais novo. */
  list(): Promise<CycleClosing[]>;
  /** Anota os que ainda não existem; nunca sobrescreve um que já está anotado. */
  record(closings: readonly CycleClosing[]): Promise<void>;
};

export class PostgresCycleClosingRepository implements CycleClosingRepository {
  private readonly database: Database;
  private readonly mapper: CycleClosingMapper;

  constructor(database: Database, mapper: CycleClosingMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async list(): Promise<CycleClosing[]> {
    const rows = await this.database<CycleClosingModel[]>`
      SELECT cycle_start, planned_count
        FROM cycle_closings
       WHERE deleted_at IS NULL
       ORDER BY cycle_start
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async record(closings: readonly CycleClosing[]): Promise<void> {
    for (const closing of closings) {
      const row = this.mapper.toDatabase(closing);
      await this.database`
        INSERT INTO cycle_closings (cycle_start, planned_count)
        VALUES (${row.cycle_start}, ${row.planned_count})
        ON CONFLICT (cycle_start) DO NOTHING
      `;
    }
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryCycleClosingRepository implements CycleClosingRepository {
  private readonly closingsByStart = new Map<string, CycleClosing>();

  async list(): Promise<CycleClosing[]> {
    return [...this.closingsByStart.values()].sort((first, second) =>
      first.cycleStart.localeCompare(second.cycleStart),
    );
  }

  async record(closings: readonly CycleClosing[]): Promise<void> {
    for (const closing of closings) {
      if (!this.closingsByStart.has(closing.cycleStart)) {
        this.closingsByStart.set(closing.cycleStart, closing);
      }
    }
  }
}
