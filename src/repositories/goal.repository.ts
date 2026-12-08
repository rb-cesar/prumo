import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { type Goal, goalRowSchema } from "../schemas/goal.schema";

/** A ponte entre o app e as metas guardadas. O guardado não está aqui: sai dos aportes. */
export type GoalRepository = {
  list(): Promise<Goal[]>;
  save(goal: Goal): Promise<void>;
  /** Apaga marcando `deletedAt`: os aportes da meta continuam nos lançamentos (BR-M07). */
  remove(goalId: string): Promise<void>;
};

export class SqliteGoalRepository implements GoalRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  async list(): Promise<Goal[]> {
    const rows = await this.database.queryAll<unknown>(
      `SELECT id, title, target_in_cents, initial_saved_in_cents, due_date
         FROM goals WHERE deleted_at IS NULL ORDER BY rowid`,
    );
    return rows.map((row) => goalRowSchema.parse(row));
  }

  async save(goal: Goal): Promise<void> {
    await this.database.run(
      `INSERT INTO goals (id, title, target_in_cents, initial_saved_in_cents, due_date,
                          updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT (id) DO UPDATE SET
         title = excluded.title, target_in_cents = excluded.target_in_cents,
         initial_saved_in_cents = excluded.initial_saved_in_cents,
         due_date = excluded.due_date, updated_at = excluded.updated_at, deleted_at = NULL`,
      [
        goal.id,
        goal.title,
        goal.targetInCents,
        goal.initialSavedInCents,
        goal.dueDate,
        this.clock.now().toISOString(),
      ],
    );
  }

  async remove(goalId: string): Promise<void> {
    const removedAt = this.clock.now().toISOString();
    await this.database.run("UPDATE goals SET deleted_at = ?, updated_at = ? WHERE id = ?", [
      removedAt,
      removedAt,
      goalId,
    ]);
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryGoalRepository implements GoalRepository {
  private readonly goalsById: Map<string, Goal>;

  constructor(seed: readonly Goal[] = []) {
    this.goalsById = new Map(seed.map((goal) => [goal.id, goal]));
  }

  async list(): Promise<Goal[]> {
    return [...this.goalsById.values()];
  }

  async save(goal: Goal): Promise<void> {
    this.goalsById.set(goal.id, goal);
  }

  async remove(goalId: string): Promise<void> {
    this.goalsById.delete(goalId);
  }
}
