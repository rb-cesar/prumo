import type { Task } from "../../../../schemas/task.schema";
import { TaskDisplay, type TaskRowView } from "./task-display";

/** As linhas de uma lista de tarefas, na ordem em que a lista está. */
export class TaskRows {
  private readonly tasks: readonly Task[];

  constructor(tasks: readonly Task[]) {
    this.tasks = tasks;
  }

  toViews(today: string): TaskRowView[] {
    return this.tasks.map((task) => new TaskDisplay(task).toRowView(today));
  }
}
