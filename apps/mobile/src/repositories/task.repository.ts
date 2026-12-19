import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { type Task, taskRowSchema } from "../schemas/task.schema";

/** A ponte entre o app e as tarefas guardadas. */
export type TaskRepository = {
  list(): Promise<Task[]>;
  save(task: Task): Promise<void>;
  /** Apaga marcando `deletedAt`, para a exclusão poder viajar numa sincronização futura. */
  remove(taskId: string): Promise<void>;
};

export class SqliteTaskRepository implements TaskRepository {
  private readonly database: SqlDatabase;
  private readonly clock: Clock;

  constructor(database: SqlDatabase = appDatabase, clock: Clock = new SystemClock()) {
    this.database = database;
    this.clock = clock;
  }

  async list(): Promise<Task[]> {
    const rows = await this.database.queryAll<unknown>(
      `SELECT id, title, stage, priority, due_date, due_time, cycle_start, amount_in_cents,
              money_direction, envelope_id, done_date
         FROM tasks WHERE deleted_at IS NULL`,
    );
    return rows.map((row) => taskRowSchema.parse(row));
  }

  async save(task: Task): Promise<void> {
    await this.database.run(
      `INSERT INTO tasks (id, title, stage, priority, due_date, due_time, cycle_start,
                          amount_in_cents, money_direction, envelope_id, done_date, updated_at,
                          deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT (id) DO UPDATE SET
         title = excluded.title, stage = excluded.stage, priority = excluded.priority,
         due_date = excluded.due_date, due_time = excluded.due_time,
         cycle_start = excluded.cycle_start,
         amount_in_cents = excluded.amount_in_cents, money_direction = excluded.money_direction,
         envelope_id = excluded.envelope_id, done_date = excluded.done_date,
         updated_at = excluded.updated_at, deleted_at = NULL`,
      [
        task.id,
        task.title,
        task.stage,
        task.priority,
        task.dueDate,
        task.dueTime,
        task.cycleStart,
        task.money?.amountInCents ?? null,
        task.money?.direction ?? null,
        task.money?.envelopeId ?? null,
        task.doneDate,
        this.clock.now().toISOString(),
      ],
    );
  }

  async remove(taskId: string): Promise<void> {
    const removedAt = this.clock.now().toISOString();
    await this.database.run("UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?", [
      removedAt,
      removedAt,
      taskId,
    ]);
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryTaskRepository implements TaskRepository {
  private readonly tasksById: Map<string, Task>;

  constructor(seed: readonly Task[] = []) {
    this.tasksById = new Map(seed.map((task) => [task.id, task]));
  }

  async list(): Promise<Task[]> {
    return [...this.tasksById.values()];
  }

  async save(task: Task): Promise<void> {
    this.tasksById.set(task.id, task);
  }

  async remove(taskId: string): Promise<void> {
    this.tasksById.delete(taskId);
  }
}
