import type { Task } from "@prumo/shared/schemas/task.schema";
import type { TaskEvent, TaskEventKind, TaskOrigin } from "@prumo/shared/schemas/task-event.schema";
import type { Database } from "../infra/database/database.ts";
import type { TaskMapper } from "../mappers/task.mapper.ts";
import type { TaskEventMapper } from "../mappers/task-event.mapper.ts";
import type { TaskModel } from "../models/task.model.ts";
import type { TaskEventModel } from "../models/task-event.model.ts";

/** O que aconteceu e por quem: fica guardado junto com a mudança, ou nenhum dos dois. */
export type TaskChange = {
  kind: Exclude<TaskEventKind, "created" | "removed">;
  origin: TaskOrigin;
};

export type TaskRepository = {
  /** Todas, na ordem em que foram criadas. */
  list(): Promise<Task[]>;
  findById(taskId: string): Promise<Task | null>;
  /** Todas ou nenhuma. Um id que já existe, mesmo de uma excluída, fica como está. */
  add(tasks: readonly Task[], origin: TaskOrigin): Promise<void>;
  save(task: Task, change: TaskChange): Promise<void>;
  /** Exclusão lógica. */
  remove(taskId: string, origin: TaskOrigin): Promise<void>;
  /** As tarefas do milestone ficam soltas. */
  releaseFromMilestone(milestoneId: string, origin: TaskOrigin): Promise<void>;
  /** O que aconteceu com uma tarefa, do mais novo para o mais antigo. */
  listEvents(taskId: string): Promise<TaskEvent[]>;
  /** O que os fluxos ainda não leram, na ordem em que aconteceu. */
  listEventsUnreadByFlows(): Promise<TaskEvent[]>;
  markEventReadByFlows(sequence: number): Promise<void>;
};

export class PostgresTaskRepository implements TaskRepository {
  private readonly database: Database;
  private readonly mapper: TaskMapper;
  private readonly eventMapper: TaskEventMapper;

  constructor(database: Database, mapper: TaskMapper, eventMapper: TaskEventMapper) {
    this.database = database;
    this.mapper = mapper;
    this.eventMapper = eventMapper;
  }

  async list(): Promise<Task[]> {
    const rows = await this.database<TaskModel[]>`
      SELECT id, title, status, priority, due_date, due_time, milestone_id, amount_in_cents,
             money_direction, envelope_id, closed_date
        FROM tasks
       WHERE deleted_at IS NULL
       ORDER BY created_at, id
    `;
    return rows.map((row) => this.mapper.fromDatabase(row));
  }

  async findById(taskId: string): Promise<Task | null> {
    const [row] = await this.database<TaskModel[]>`
      SELECT id, title, status, priority, due_date, due_time, milestone_id, amount_in_cents,
             money_direction, envelope_id, closed_date
        FROM tasks
       WHERE id = ${taskId} AND deleted_at IS NULL
    `;
    return row === undefined ? null : this.mapper.fromDatabase(row);
  }

  async add(tasks: readonly Task[], origin: TaskOrigin): Promise<void> {
    const rows = tasks.map((task) => this.mapper.toDatabase(task));
    await this.database.begin(async (transaction) => {
      for (const row of rows) {
        // A que nasce fechada tem os dois eventos.
        await transaction`
          WITH added AS (
            INSERT INTO tasks (id, title, status, priority, due_date, due_time, milestone_id,
                               amount_in_cents, money_direction, envelope_id, closed_date)
            VALUES (${row.id}, ${row.title}, ${row.status}, ${row.priority}, ${row.due_date},
                    ${row.due_time}, ${row.milestone_id}, ${row.amount_in_cents},
                    ${row.money_direction}, ${row.envelope_id}, ${row.closed_date})
            ON CONFLICT (id) DO NOTHING
            RETURNING id, status
          )
          INSERT INTO task_events (task_id, kind, origin)
          SELECT added.id, events.kind, ${origin}
            FROM added
            JOIN (VALUES (1, 'created'), (2, 'closed')) AS events (position, kind)
              ON events.kind = 'created' OR added.status = 'closed'
           ORDER BY events.position
        `;
      }
    });
  }

  async save(task: Task, { kind, origin }: TaskChange): Promise<void> {
    const row = this.mapper.toDatabase(task);
    await this.database`
      WITH saved AS (
        UPDATE tasks
           SET title = ${row.title},
               status = ${row.status},
               priority = ${row.priority},
               due_date = ${row.due_date},
               due_time = ${row.due_time},
               milestone_id = ${row.milestone_id},
               amount_in_cents = ${row.amount_in_cents},
               money_direction = ${row.money_direction},
               envelope_id = ${row.envelope_id},
               closed_date = ${row.closed_date},
               updated_at = now()
         WHERE id = ${row.id} AND deleted_at IS NULL
        RETURNING id
      )
      INSERT INTO task_events (task_id, kind, origin) SELECT id, ${kind}, ${origin} FROM saved
    `;
  }

  async remove(taskId: string, origin: TaskOrigin): Promise<void> {
    await this.database`
      WITH removed AS (
        UPDATE tasks
           SET deleted_at = now(), updated_at = now()
         WHERE id = ${taskId} AND deleted_at IS NULL
        RETURNING id
      )
      INSERT INTO task_events (task_id, kind, origin) SELECT id, 'removed', ${origin} FROM removed
    `;
  }

  async releaseFromMilestone(milestoneId: string, origin: TaskOrigin): Promise<void> {
    await this.database`
      WITH released AS (
        UPDATE tasks
           SET milestone_id = NULL, updated_at = now()
         WHERE milestone_id = ${milestoneId} AND deleted_at IS NULL
        RETURNING id
      )
      INSERT INTO task_events (task_id, kind, origin) SELECT id, 'edited', ${origin} FROM released
    `;
  }

  async listEvents(taskId: string): Promise<TaskEvent[]> {
    const rows = await this.database<TaskEventModel[]>`
      SELECT sequence, task_id, kind, origin, happened_at
        FROM task_events
       WHERE task_id = ${taskId}
       ORDER BY sequence DESC
    `;
    return rows.map((row) => this.eventMapper.fromDatabase(row));
  }

  async listEventsUnreadByFlows(): Promise<TaskEvent[]> {
    const rows = await this.database<TaskEventModel[]>`
      SELECT sequence, task_id, kind, origin, happened_at
        FROM task_events
       WHERE NOT is_read_by_flows
       ORDER BY sequence
    `;
    return rows.map((row) => this.eventMapper.fromDatabase(row));
  }

  async markEventReadByFlows(sequence: number): Promise<void> {
    await this.database`
      UPDATE task_events SET is_read_by_flows = true WHERE sequence = ${sequence}
    `;
  }
}

export class InMemoryTaskRepository implements TaskRepository {
  private readonly tasksById = new Map<string, Task>();
  private readonly removedIds = new Set<string>();
  private readonly events: TaskEvent[] = [];
  private readonly readSequences = new Set<number>();

  async list(): Promise<Task[]> {
    return [...this.tasksById.values()].filter(({ id }) => !this.removedIds.has(id));
  }

  async findById(taskId: string): Promise<Task | null> {
    return (await this.list()).find((task) => task.id === taskId) ?? null;
  }

  async add(tasks: readonly Task[], origin: TaskOrigin): Promise<void> {
    for (const task of tasks.filter(({ id }) => !this.tasksById.has(id))) {
      this.tasksById.set(task.id, task);
      this.note(task.id, "created", origin);
      if (task.status === "closed") this.note(task.id, "closed", origin);
    }
  }

  async save(task: Task, { kind, origin }: TaskChange): Promise<void> {
    if ((await this.findById(task.id)) === null) return;
    this.tasksById.set(task.id, task);
    this.note(task.id, kind, origin);
  }

  async remove(taskId: string, origin: TaskOrigin): Promise<void> {
    if ((await this.findById(taskId)) === null) return;
    this.removedIds.add(taskId);
    this.note(taskId, "removed", origin);
  }

  async releaseFromMilestone(milestoneId: string, origin: TaskOrigin): Promise<void> {
    for (const task of await this.list()) {
      if (task.milestoneId !== milestoneId) continue;
      await this.save({ ...task, milestoneId: null }, { kind: "edited", origin });
    }
  }

  async listEvents(taskId: string): Promise<TaskEvent[]> {
    return this.events.filter((event) => event.taskId === taskId).reverse();
  }

  async listEventsUnreadByFlows(): Promise<TaskEvent[]> {
    return this.events.filter(({ sequence }) => !this.readSequences.has(sequence));
  }

  async markEventReadByFlows(sequence: number): Promise<void> {
    this.readSequences.add(sequence);
  }

  private note(taskId: string, kind: TaskEventKind, origin: TaskOrigin): void {
    const sequence = this.events.length + 1;
    this.events.push({ sequence, taskId, kind, origin, happenedAt: new Date().toISOString() });
  }
}
