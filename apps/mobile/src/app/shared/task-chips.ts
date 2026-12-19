import type { DatedTask } from "@/controllers/task.controller";
import { taskDueText } from "./task-due";

export type TaskChipView = { text: string; tone: "neg" | "near" | null };

/** Os selos de uma tarefa aberta, iguais em todas as listas: o prazo (ou o atraso) e a prioridade alta. */
export function taskChips(task: DatedTask, today: string): TaskChipView[] {
  const chips: TaskChipView[] = [];
  const { overdueDays } = task;
  const dueText = taskDueText(task, today);
  if (overdueDays !== null) {
    chips.push({
      text: `Atrasada ${overdueDays} ${overdueDays === 1 ? "dia" : "dias"}`,
      tone: "neg",
    });
  } else if (dueText !== null) {
    chips.push({ text: dueText, tone: task.dueDate === today ? "near" : null });
  }
  if (task.priority === "high") chips.push({ text: "Alta", tone: "near" });
  return chips;
}
