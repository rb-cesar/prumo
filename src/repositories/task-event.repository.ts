import { appDatabase } from "../infra/database/app-database";
import type { SqlDatabase } from "../infra/database/sql-database";
import { type TaskEvent, taskEventRowSchema } from "../schemas/task-event.schema";

/** A leitura do que aconteceu com as tarefas. Quem grava é o `TaskRepository`, junto da tarefa. */
export type TaskEventRepository = {
  /** Do mais novo para o mais antigo. */
  listOfTask(taskId: string): Promise<TaskEvent[]>;
  /** Os que vieram depois do `sequence` dado, na ordem em que aconteceram. */
  listAfter(sequence: number): Promise<TaskEvent[]>;
};

const SELECT_EVENTS = "SELECT sequence, task_id, kind, origin, happened_at FROM task_events";

export class SqliteTaskEventRepository implements TaskEventRepository {
  private readonly database: SqlDatabase;

  constructor(database: SqlDatabase = appDatabase) {
    this.database = database;
  }

  async listOfTask(taskId: string): Promise<TaskEvent[]> {
    const rows = await this.database.queryAll<unknown>(
      `${SELECT_EVENTS} WHERE task_id = ? ORDER BY sequence DESC`,
      [taskId],
    );
    return rows.map((row) => taskEventRowSchema.parse(row));
  }

  async listAfter(sequence: number): Promise<TaskEvent[]> {
    const rows = await this.database.queryAll<unknown>(
      `${SELECT_EVENTS} WHERE sequence > ? ORDER BY sequence`,
      [sequence],
    );
    return rows.map((row) => taskEventRowSchema.parse(row));
  }
}

/** Guarda na memória: para os testes. */
export class InMemoryTaskEventRepository implements TaskEventRepository {
  private readonly events: readonly TaskEvent[];

  constructor(seed: readonly TaskEvent[] = []) {
    this.events = [...seed].sort((first, second) => first.sequence - second.sequence);
  }

  async listOfTask(taskId: string): Promise<TaskEvent[]> {
    return this.events.filter((event) => event.taskId === taskId).reverse();
  }

  async listAfter(sequence: number): Promise<TaskEvent[]> {
    return this.events.filter((event) => event.sequence > sequence);
  }
}
