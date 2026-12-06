import type { Task } from "../../schemas/task.schema";
import { AgendaService } from "../../services/agenda.service";
import { taskDueText } from "./task-due";

const agendaService = new AgendaService();

export type TaskChipView = { text: string; tone: "neg" | "near" | null };

/** Os selos de uma tarefa aberta, iguais em todas as listas: o prazo (ou o atraso) e a prioridade alta. */
export function taskChips(task: Task, today: string): TaskChipView[] {
  const chips: TaskChipView[] = [];
  const overdueDays = agendaService.overdueDays(task, today);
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
