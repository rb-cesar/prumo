import type { RoutineItemName, RoutineReport } from "@prumo/shared/schemas/routine.schema";
import type { Database, JsonValue } from "../infra/database/database.ts";

export type RoutineState = {
  times: string[];
  ranAt: Date | null;
  /** Por parte, `ISO` da última olhada que deu certo. */
  checked: Partial<Record<RoutineItemName, string>>;
  report: RoutineReport | null;
};

export type RoutineRepository = {
  find(): Promise<RoutineState>;
  save(state: RoutineState): Promise<void>;
};

type Row = Omit<RoutineState, "ranAt"> & { ran_at: Date | null };

export class PostgresRoutineRepository implements RoutineRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async find(): Promise<RoutineState> {
    const [row] = await this.database<Row[]>`
      SELECT times, ran_at, checked, report FROM routine WHERE id
    `;
    if (!row) throw new Error("A linha da rotina não existe: falta a migração 0018.");
    const { ran_at: ranAt, ...state } = row;
    return { ...state, ranAt };
  }

  async save({ times, ranAt, checked, report }: RoutineState): Promise<void> {
    const json = (value: unknown) => this.database.json(value as JsonValue);
    await this.database`
      UPDATE routine
      SET times = ${json(times)}, ran_at = ${ranAt}, checked = ${json(checked)},
          report = ${report === null ? null : json(report)}
      WHERE id
    `;
  }
}

export class InMemoryRoutineRepository implements RoutineRepository {
  private state: RoutineState = {
    times: ["07:00", "18:00"],
    ranAt: null,
    checked: {},
    report: null,
  };

  async find(): Promise<RoutineState> {
    return structuredClone(this.state);
  }

  async save(state: RoutineState): Promise<void> {
    this.state = structuredClone(state);
  }
}
