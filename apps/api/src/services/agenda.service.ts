import { daysBetween } from "@prumo/shared/helpers/iso-date";
import type { Task, TaskBoardResponse } from "@prumo/shared/schemas/task.schema";

/** Quantos dias à frente a agenda olha: vencimentos e contas a pagar. */
const UPCOMING_WINDOW_IN_DAYS = 7;

/** Por prazo; as sem prazo por último. */
function byDueDate(first: Task, second: Task): number {
  return (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9");
}

export class AgendaService {
  /** Só as abertas. Foco: vencidas, de hoje e em Fazendo. */
  of(tasks: readonly Task[], today: string): TaskBoardResponse["agenda"] {
    const openTasks = tasks.filter((task) => task.stage !== "done").sort(byDueDate);
    const isInFocus = (task: Task) =>
      (task.dueDate !== null && task.dueDate <= today) || task.stage === "doing";
    const isDueSoon = (task: Task) => this.isDueSoon(task.dueDate, today);
    return {
      focusTaskIds: openTasks.filter(isInFocus).map((task) => task.id),
      upcomingTaskIds: openTasks
        .filter((task) => isDueSoon(task) && !isInFocus(task))
        .map((task) => task.id),
      amountDueSoonInCents: openTasks
        .filter((task) => task.money?.direction === "expense" && isDueSoon(task))
        .reduce((total, task) => total + (task.money?.amountInCents ?? 0), 0),
    };
  }

  isDueSoon(dueDate: string | null, today: string): boolean {
    return dueDate !== null && daysBetween(today, dueDate) <= UPCOMING_WINDOW_IN_DAYS;
  }

  /** BR-T04: dias de atraso, ou `null` se não está atrasada. Feita nunca está. */
  overdueDays({ dueDate, stage }: Task, today: string): number | null {
    if (dueDate === null || stage === "done" || dueDate >= today) return null;
    return daysBetween(dueDate, today);
  }
}
