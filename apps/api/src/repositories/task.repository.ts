import type { NewEvent } from "@prumo/event-log";
import type { Task } from "@prumo/shared/schemas/task.schema";
import type { Database } from "../infra/database/database.ts";
import type { TaskMapper } from "../mappers/task.mapper.ts";
import type { TaskModel } from "../models/task.model.ts";
import { InMemoryEventRepository, type PostgresEventRepository } from "./event.repository.ts";

/*
 * Toda mudança chega com os seus eventos, e os dois são guardados juntos ou nenhum. Sem mudança (id
 * repetido, tarefa excluída), o evento também não é guardado.
 */

export type NewTask = { task: Task; events: readonly NewEvent[] };

export type TaskRepository = {
  /** Todas, na ordem em que foram criadas. */
  list(): Promise<Task[]>;
  findById(taskId: string): Promise<Task | null>;
  /** Todas ou nenhuma. Um id que já existe, mesmo de uma excluída, fica como está. */
  add(tasks: readonly NewTask[]): Promise<void>;
  save(task: Task, events: readonly NewEvent[]): Promise<void>;
  /** Exclusão lógica. */
  remove(taskId: string, events: readonly NewEvent[]): Promise<void>;
  /** As tarefas do milestone ficam soltas. */
  releaseFromMilestone(milestoneId: string, eventOf: (released: Task) => NewEvent): Promise<void>;
};

export class PostgresTaskRepository implements TaskRepository {
  private readonly database: Database;
  private readonly mapper: TaskMapper;
  private readonly eventRepository: PostgresEventRepository;

  constructor(database: Database, mapper: TaskMapper, eventRepository: PostgresEventRepository) {
    this.database = database;
    this.mapper = mapper;
    this.eventRepository = eventRepository;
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

  async add(tasks: readonly NewTask[]): Promise<void> {
    await this.database.begin(async (transaction) => {
      for (const { task, events } of tasks) {
        const row = this.mapper.toDatabase(task);
        const added = await transaction`
          INSERT INTO tasks (id, title, status, priority, due_date, due_time, milestone_id,
                             amount_in_cents, money_direction, envelope_id, closed_date)
          VALUES (${row.id}, ${row.title}, ${row.status}, ${row.priority}, ${row.due_date},
                  ${row.due_time}, ${row.milestone_id}, ${row.amount_in_cents},
                  ${row.money_direction}, ${row.envelope_id}, ${row.closed_date})
          ON CONFLICT (id) DO NOTHING
          RETURNING id
        `;
        if (added.length > 0) await this.eventRepository.append(events, transaction);
      }
    });
  }

  async save(task: Task, events: readonly NewEvent[]): Promise<void> {
    const row = this.mapper.toDatabase(task);
    await this.database.begin(async (transaction) => {
      const saved = await transaction`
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
      `;
      if (saved.length > 0) await this.eventRepository.append(events, transaction);
    });
  }

  async remove(taskId: string, events: readonly NewEvent[]): Promise<void> {
    await this.database.begin(async (transaction) => {
      const removed = await transaction`
        UPDATE tasks
           SET deleted_at = now(), updated_at = now()
         WHERE id = ${taskId} AND deleted_at IS NULL
        RETURNING id
      `;
      if (removed.length > 0) await this.eventRepository.append(events, transaction);
    });
  }

  async releaseFromMilestone(
    milestoneId: string,
    eventOf: (released: Task) => NewEvent,
  ): Promise<void> {
    await this.database.begin(async (transaction) => {
      const released = await transaction<TaskModel[]>`
        UPDATE tasks
           SET milestone_id = NULL, updated_at = now()
         WHERE milestone_id = ${milestoneId} AND deleted_at IS NULL
        RETURNING id, title, status, priority, due_date, due_time, milestone_id, amount_in_cents,
                  money_direction, envelope_id, closed_date
      `;
      const events = released.map((row) => eventOf(this.mapper.fromDatabase(row)));
      await this.eventRepository.append(events, transaction);
    });
  }
}

export class InMemoryTaskRepository implements TaskRepository {
  private readonly tasksById = new Map<string, Task>();
  private readonly removedIds = new Set<string>();
  private readonly eventRepository: InMemoryEventRepository;

  constructor(eventRepository = new InMemoryEventRepository()) {
    this.eventRepository = eventRepository;
  }

  async list(): Promise<Task[]> {
    return [...this.tasksById.values()].filter(({ id }) => !this.removedIds.has(id));
  }

  async findById(taskId: string): Promise<Task | null> {
    return (await this.list()).find((task) => task.id === taskId) ?? null;
  }

  async add(tasks: readonly NewTask[]): Promise<void> {
    for (const { task, events } of tasks) {
      if (this.tasksById.has(task.id)) continue;
      this.tasksById.set(task.id, task);
      await this.eventRepository.append(events);
    }
  }

  async save(task: Task, events: readonly NewEvent[]): Promise<void> {
    if ((await this.findById(task.id)) === null) return;
    this.tasksById.set(task.id, task);
    await this.eventRepository.append(events);
  }

  async remove(taskId: string, events: readonly NewEvent[]): Promise<void> {
    if ((await this.findById(taskId)) === null) return;
    this.removedIds.add(taskId);
    await this.eventRepository.append(events);
  }

  async releaseFromMilestone(
    milestoneId: string,
    eventOf: (released: Task) => NewEvent,
  ): Promise<void> {
    for (const task of await this.list()) {
      if (task.milestoneId !== milestoneId) continue;
      const released = { ...task, milestoneId: null };
      await this.save(released, [eventOf(released)]);
    }
  }
}
