import { describeDay } from "@prumo/shared/helpers/day-labels";
import type { Task } from "@prumo/shared/schemas/task.schema";

/**
 * O prazo de uma tarefa como as telas o escrevem, com o horário quando há: "Hoje · 20:30", "Amanhã" ou
 * "dom, 15 nov · 09:00". `null` quando a tarefa não tem prazo.
 */
function taskDueText(task: Pick<Task, "dueDate" | "dueTime">, today: string): string | null {
  const { dueDate, dueTime } = task;
  if (dueDate === null) return null;
  const dayText = describeDay(dueDate, today);
  return dueTime === null ? dayText : `${dayText} · ${dueTime}`;
}

export const taskDueMapper = { toText: taskDueText };
