import type { TaskList } from "../../../domain/tasks/task-list";
import { TaskDisplay, type TaskRowView } from "./task-display";

/** As linhas de uma lista de pendências, na ordem em que a lista está. */
export class TaskRows {
  private readonly list: TaskList;

  constructor(list: TaskList) {
    this.list = list;
  }

  toViews(today: string): TaskRowView[] {
    return this.list.toArray().map((task) => new TaskDisplay(task).toRowView(today));
  }
}
