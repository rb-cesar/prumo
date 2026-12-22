import { daysBetween } from "@prumo/shared/helpers/iso-date";
import type { Task, TaskBoardResponse } from "@prumo/shared/schemas/task.schema";

/** Quantos dias à frente a agenda olha: vencimentos e contas a pagar. */
const UPCOMING_WINDOW_IN_DAYS = 7;

/** Por prazo; as sem prazo por último. */
function byDueDate(first: Task, second: Task): number {
  return (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9");
}

/** O olhar sobre os prazos a partir de hoje. "Hoje" entra por parâmetro. */
export class AgendaService {
  /**
   * O que pede atenção e o que vence na semana, só entre as abertas. Para hoje: prazo vencido ou de
   * hoje, mais as que estão em Fazendo. A pagar: gastos vencidos ou com prazo em até 7 dias.
   */
  of(tasks: readonly Task[], today: string): TaskBoardResponse["agenda"] {
    const openTasks = tasks.filter((task) => task.stage !== "done").sort(byDueDate);
    const isInFocus = (task: Task) =>
      (task.dueDate !== null && task.dueDate <= today) || task.stage === "doing";
    const isDueSoon = (task: Task) =>
      task.dueDate !== null && daysBetween(today, task.dueDate) <= UPCOMING_WINDOW_IN_DAYS;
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

  /** BR-T04: dias de atraso, ou `null` se não está atrasada. Feita nunca está. */
  overdueDays({ dueDate, stage }: Task, today: string): number | null {
    if (dueDate === null || stage === "done" || dueDate >= today) return null;
    return daysBetween(dueDate, today);
  }
}
