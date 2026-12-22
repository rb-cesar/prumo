import type { Task } from "@prumo/shared/schemas/task.schema";
import type { Database } from "../infra/database/database.ts";
import type { TaskMapper } from "../mappers/task.mapper.ts";
import type { TaskModel } from "../models/task.model.ts";

/** A ponte com as tarefas guardadas. */
export type TaskRepository = {
  /** Todas, na ordem em que foram criadas. */
  list(): Promise<Task[]>;
  findById(taskId: string): Promise<Task | null>;
  save(task: Task): Promise<void>;
  /** Só marca como excluída: um pedido repetido não a traz de volta. */
  remove(taskId: string): Promise<void>;
};

export class PostgresTaskRepository implements TaskRepository {
  private readonly database: Database;
  private readonly mapper: TaskMapper;

  constructor(database: Database, mapper: TaskMapper) {
    this.database = database;
    this.mapper = mapper;
  }

  async list(): Promise<Task[]> {
    const rows = await this.database<TaskModel[]>`
      SELECT id, title, stage, priority, due_date, due_time, cycle_start, amount_in_cents,
             money_direction, envelope_id, done_date
        FROM tasks
       WHERE deleted_at IS NULL
       ORDER BY created_at, id
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async findById(taskId: string): Promise<Task | null> {
    const [row] = await this.database<TaskModel[]>`
      SELECT id, title, stage, priority, due_date, due_time, cycle_start, amount_in_cents,
             money_direction, envelope_id, done_date
        FROM tasks
       WHERE id = ${taskId} AND deleted_at IS NULL
    `;
    return row === undefined ? null : this.mapper.fromDatabase(row);
  }

  async save(task: Task): Promise<void> {
    const row = this.mapper.toDatabase(task);
    await this.database`
      INSERT INTO tasks (id, title, stage, priority, due_date, due_time, cycle_start,
                         amount_in_cents, money_direction, envelope_id, done_date)
      VALUES (${row.id}, ${row.title}, ${row.stage}, ${row.priority}, ${row.due_date},
              ${row.due_time}, ${row.cycle_start}, ${row.amount_in_cents},
              ${row.money_direction}, ${row.envelope_id}, ${row.done_date})
      ON CONFLICT (id) DO UPDATE SET
        title = excluded.title,
        stage = excluded.stage,
        priority = excluded.priority,
        due_date = excluded.due_date,
        due_time = excluded.due_time,
        cycle_start = excluded.cycle_start,
        amount_in_cents = excluded.amount_in_cents,
        money_direction = excluded.money_direction,
        envelope_id = excluded.envelope_id,
        done_date = excluded.done_date,
        updated_at = now()
    `;
  }

  async remove(taskId: string): Promise<void> {
    await this.database`
      UPDATE tasks
         SET deleted_at = now(), updated_at = now()
       WHERE id = ${taskId} AND deleted_at IS NULL
    `;
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryTaskRepository implements TaskRepository {
  private readonly tasksById = new Map<string, Task>();
  private readonly removedIds = new Set<string>();

  async list(): Promise<Task[]> {
    return [...this.tasksById.values()].filter(({ id }) => !this.removedIds.has(id));
  }

  async findById(taskId: string): Promise<Task | null> {
    return (await this.list()).find((task) => task.id === taskId) ?? null;
  }

  async save(task: Task): Promise<void> {
    this.tasksById.set(task.id, task);
  }

  async remove(taskId: string): Promise<void> {
    this.removedIds.add(taskId);
  }
}
