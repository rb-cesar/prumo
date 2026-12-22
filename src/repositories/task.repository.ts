import type { Clock } from "../infra/clock";
import { appDatabase } from "../infra/database/app-database";
import type { SqlCommand, SqlDatabase } from "../infra/database/sql-database";
import { SystemClock } from "../infra/system-clock";
import { type Task, taskRowSchema } from "../schemas/task.schema";
import type { TaskEventKind, TaskOrigin } from "../schemas/task-event.schema";

/** Uma tarefa como fica depois da mudança, o que aconteceu com ela, na ordem, e por quem. */
export type TaskChange = Readonly<{
  task: Task;
  kinds: readonly TaskEventKind[];
  origin: TaskOrigin;
}>;

/** A ponte entre o app e as tarefas guardadas. */
export type TaskRepository = {
  list(): Promise<Task[]>;
  /**
   * O único jeito de gravar: cada tarefa vai junto com os eventos dela. Todas as mudanças valem, ou
   * nenhuma. O evento `removed` marca a exclusão, para ela poder viajar numa sincronização futura.
   */
  record(changes: readonly TaskChange[]): Promise<void>;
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
      `SELECT id, title, status, priority, due_date, due_time, milestone_id, amount_in_cents,
              money_direction, envelope_id, closed_date
         FROM tasks WHERE deleted_at IS NULL ORDER BY rowid`,
    );
    return rows.map((row) => taskRowSchema.parse(row));
  }

  async record(changes: readonly TaskChange[]): Promise<void> {
    const now = this.clock.now().toISOString();
    await this.database.runAll(
      changes.flatMap((change) => [
        this.saveCommand(change, now),
        ...change.kinds.map((kind) => this.eventCommand(change, kind, now)),
      ]),
    );
  }

  private saveCommand({ task, kinds }: TaskChange, now: string): SqlCommand {
    return {
      sql: `INSERT INTO tasks (id, title, status, priority, due_date, due_time, milestone_id,
                               amount_in_cents, money_direction, envelope_id, closed_date,
                               updated_at, deleted_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (id) DO UPDATE SET
              title = excluded.title, status = excluded.status, priority = excluded.priority,
              due_date = excluded.due_date, due_time = excluded.due_time,
              milestone_id = excluded.milestone_id, amount_in_cents = excluded.amount_in_cents,
              money_direction = excluded.money_direction, envelope_id = excluded.envelope_id,
              closed_date = excluded.closed_date, updated_at = excluded.updated_at,
              deleted_at = excluded.deleted_at`,
      parameters: [
        task.id,
        task.title,
        task.status,
        task.priority,
        task.dueDate,
        task.dueTime,
        task.milestoneId,
        task.money?.amountInCents ?? null,
        task.money?.direction ?? null,
        task.money?.envelopeId ?? null,
        task.closedDate,
        now,
        kinds.includes("removed") ? now : null,
      ],
    };
  }

  private eventCommand({ task, origin }: TaskChange, kind: TaskEventKind, now: string): SqlCommand {
    return {
      sql: "INSERT INTO task_events (task_id, kind, origin, happened_at) VALUES (?, ?, ?, ?)",
      parameters: [task.id, kind, origin, now],
    };
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryTaskRepository implements TaskRepository {
  /** Tudo o que foi gravado, na ordem. */
  readonly recorded: TaskChange[] = [];
  private readonly tasksById: Map<string, Task>;

  constructor(seed: readonly Task[] = []) {
    this.tasksById = new Map(seed.map((task) => [task.id, task]));
  }

  async list(): Promise<Task[]> {
    return [...this.tasksById.values()];
  }

  async record(changes: readonly TaskChange[]): Promise<void> {
    for (const change of changes) {
      this.recorded.push(change);
      if (change.kinds.includes("removed")) this.tasksById.delete(change.task.id);
      else this.tasksById.set(change.task.id, change.task);
    }
  }
}
