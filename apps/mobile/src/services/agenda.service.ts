import { daysBetween } from "@prumo/shared/helpers/iso-date";
import type { Task } from "../schemas/task.schema";
import { ServiceBase } from "./_service.base";

/** Quantos dias à frente a agenda olha: vencimentos e contas a pagar. */
const UPCOMING_WINDOW_IN_DAYS = 7;

/** O que pede atenção no dia e o que vence na semana. Só tarefas abertas. */
export type Agenda = Readonly<{
  /** Para hoje: com prazo vencido ou de hoje, mais as que estão em Fazendo. Por prazo. */
  focusTasks: DatedTask[];
  /** Com prazo nos próximos 7 dias, sem repetir as de "Para hoje". Por prazo. */
  upcomingTasks: Task[];
  /** A pagar em 7 dias: gastos com prazo vencido ou dentro da janela, somados. */
  amountDueSoonInCents: number;
}>;

/** A tarefa com o atraso dela já calculado, como as listas a mostram. */
export type DatedTask = Task &
  Readonly<{
    /** Dias de atraso; `null` se não está atrasada. */
    overdueDays: number | null;
  }>;

/** Por prazo; as sem prazo por último. */
function byDueDate(first: Task, second: Task): number {
  return (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9");
}

/** O olhar sobre os prazos a partir de hoje. "Hoje" entra por parâmetro. */
export class AgendaService extends ServiceBase {
  of(tasks: readonly Task[], today: string): Agenda {
    const openTasks = tasks.filter((task) => task.stage !== "done");
    const isInFocus = (task: Task) =>
      (task.dueDate !== null && task.dueDate <= today) || task.stage === "doing";
    const isUpcoming = (task: Task) =>
      task.dueDate !== null && task.dueDate > today && this.isDueSoon(task.dueDate, today);
    return {
      focusTasks: openTasks
        .filter(isInFocus)
        .sort(byDueDate)
        .map((task) => this.dated(task, today)),
      upcomingTasks: openTasks
        .filter((task) => isUpcoming(task) && !isInFocus(task))
        .sort(byDueDate),
      amountDueSoonInCents: openTasks
        .filter(
          (task) => task.money?.direction === "expense" && this.isDueSoon(task.dueDate, today),
        )
        .reduce((total, task) => total + (task.money?.amountInCents ?? 0), 0),
    };
  }

  dated(task: Task, today: string): DatedTask {
    return { ...task, overdueDays: this.overdueDays(task, today) };
  }

  /** Prazo vencido ou dentro dos próximos 7 dias. Serve também para um prazo solto, sem tarefa. */
  isDueSoon(dueDate: string | null, today: string): boolean {
    return dueDate !== null && daysBetween(today, dueDate) <= UPCOMING_WINDOW_IN_DAYS;
  }

  /** BR-T04: tem prazo anterior a hoje e não está em Feito. */
  isOverdue(task: Task, today: string): boolean {
    return this.overdueDays(task, today) !== null;
  }

  /** Quantos dias de atraso, ou `null` se não está atrasada. */
  overdueDays(task: Task, today: string): number | null {
    const { dueDate, stage } = task;
    if (dueDate === null || stage === "done" || dueDate >= today) return null;
    return daysBetween(dueDate, today);
  }
}
