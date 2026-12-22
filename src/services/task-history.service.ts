import {
  SqliteTaskEventRepository,
  type TaskEventRepository,
} from "../repositories/task-event.repository";
import type { TaskEvent } from "../schemas/task-event.schema";
import { ServiceBase } from "./_service.base";

/** O que aconteceu com uma tarefa. */
export class TaskHistoryService extends ServiceBase {
  private readonly taskEventRepository: TaskEventRepository;

  constructor(taskEventRepository: TaskEventRepository = new SqliteTaskEventRepository()) {
    super();
    this.taskEventRepository = taskEventRepository;
  }

  /** Do mais novo para o mais antigo. */
  of(taskId: string): Promise<TaskEvent[]> {
    return this.taskEventRepository.listOfTask(taskId);
  }
}
