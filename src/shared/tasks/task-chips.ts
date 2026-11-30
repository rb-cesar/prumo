import type { Task } from "../../domain/tasks/task";
import { describeDay } from "../day-labels";

export type TaskChipView = { text: string; tone: "neg" | "near" | null };

/** Os selos de uma pendência aberta, iguais em todas as listas. */
export class TaskChips {
  private readonly task: Task;

  constructor(task: Task) {
    this.task = task;
  }

  /** O prazo (ou o atraso) e a prioridade alta. */
  toViews(today: string): TaskChipView[] {
    const { task } = this;
    const chips: TaskChipView[] = [];
    if (task.dueDate !== null) {
      const overdueDays = task.overdueDays(today);
      if (overdueDays !== null) {
        chips.push({
          text: `Atrasada ${overdueDays} ${overdueDays === 1 ? "dia" : "dias"}`,
          tone: "neg",
        });
      } else {
        const isDueToday = task.dueDate === today;
        chips.push({ text: describeDay(task.dueDate, today), tone: isDueToday ? "near" : null });
      }
    }
    if (task.priority === "high") chips.push({ text: "Alta", tone: "near" });
    return chips;
  }
}
