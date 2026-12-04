import { describeDay } from "../../../helpers/day-labels";
import type { Task } from "../../../schemas/task.schema";

/** O prazo de uma tarefa como as telas o escrevem, com o horário quando há. */
export class TaskDue {
  private readonly task: Task;

  constructor(task: Task) {
    this.task = task;
  }

  /** "Hoje · 20:30", "Amanhã" ou "dom, 15 nov · 09:00". `null` quando a tarefa não tem prazo. */
  toText(today: string): string | null {
    const { dueDate, dueTime } = this.task;
    if (dueDate === null) return null;
    const dayText = describeDay(dueDate, today);
    return dueTime === null ? dayText : `${dayText} · ${dueTime}`;
  }
}
