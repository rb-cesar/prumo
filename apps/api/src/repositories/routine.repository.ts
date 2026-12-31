import {
  DEFAULT_ROUTINE_WINDOW,
  type RoutineItemName,
  type RoutineReport,
  type RoutineWindow,
} from "@prumo/shared/schemas/routine.schema";
import type { Database, JsonValue } from "../infra/database/database.ts";

export type RoutineState = RoutineWindow & {
  ranAt: Date | null;
  /** Por parte, `ISO` da última olhada que deu certo. */
  checked: Partial<Record<RoutineItemName, string>>;
  report: RoutineReport | null;
};

export type RoutineRepository = {
  find(): Promise<RoutineState>;
  save(state: RoutineState): Promise<void>;
};

type Row = Pick<RoutineState, "checked" | "report"> & {
  starts_at: string;
  ends_at: string;
  ran_at: Date | null;
};

export class PostgresRoutineRepository implements RoutineRepository {
  private readonly database: Database;

  constructor(database: Database) {
    this.database = database;
  }

  async find(): Promise<RoutineState> {
    const [row] = await this.database<Row[]>`
      SELECT starts_at, ends_at, ran_at, checked, report FROM routine WHERE id
    `;
    if (!row) throw new Error("A linha da rotina não existe: falta a migração 0019.");
    const { starts_at: from, ends_at: to, ran_at: ranAt, checked, report } = row;
    return { from, to, ranAt, checked, report };
  }

  async save({ from, to, ranAt, checked, report }: RoutineState): Promise<void> {
    const json = (value: unknown) => this.database.json(value as JsonValue);
    await this.database`
      UPDATE routine
      SET starts_at = ${from}, ends_at = ${to}, ran_at = ${ranAt}, checked = ${json(checked)},
          report = ${report === null ? null : json(report)}
      WHERE id
    `;
  }
}

export class InMemoryRoutineRepository implements RoutineRepository {
  private state: RoutineState = {
    ...DEFAULT_ROUTINE_WINDOW,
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
