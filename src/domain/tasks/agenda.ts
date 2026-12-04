import { daysBetween } from "../../helpers/iso-date";
import type { Task } from "./task";

/** Quantos dias à frente a agenda olha: vencimentos e contas a pagar. */
const UPCOMING_WINDOW_IN_DAYS = 7;

/** O que pede atenção no dia e o que vence na semana. Só tarefas abertas. Imutável. */
export class Agenda {
  private readonly openTasks: readonly Task[];
  private readonly today: string;

  constructor(tasks: readonly Task[], today: string) {
    this.openTasks = tasks.filter((task) => task.stage !== "done");
    this.today = today;
  }

  /** Para hoje: com prazo vencido ou de hoje, mais as que estão em Fazendo. Por prazo. */
  get focusTasks(): Task[] {
    return this.openTasks.filter((task) => this.isInFocus(task)).sort(byDueDate);
  }

  /** Com prazo nos próximos 7 dias, sem repetir as de "Para hoje". Por prazo. */
  get upcomingTasks(): Task[] {
    return this.openTasks
      .filter((task) => this.isDueAfterTodayWithinWindow(task) && !this.isInFocus(task))
      .sort(byDueDate);
  }

  /** A pagar em 7 dias: gastos com prazo vencido ou dentro da janela, somados. */
  get amountDueSoonInCents(): number {
    return this.openTasks
      .filter((task) => task.money?.direction === "expense" && this.isDueWithinWindow(task))
      .reduce((total, task) => total + (task.money?.amountInCents ?? 0), 0);
  }

  private isInFocus(task: Task): boolean {
    const isDueByToday = task.dueDate !== null && task.dueDate <= this.today;
    return isDueByToday || task.stage === "doing";
  }

  /** Prazo vencido ou dentro dos próximos 7 dias. Serve também para um prazo solto, sem tarefa. */
  static isDueSoon(dueDate: string | null, today: string): boolean {
    return dueDate !== null && daysBetween(today, dueDate) <= UPCOMING_WINDOW_IN_DAYS;
  }

  private isDueWithinWindow(task: Task): boolean {
    return Agenda.isDueSoon(task.dueDate, this.today);
  }

  private isDueAfterTodayWithinWindow(task: Task): boolean {
    return task.dueDate !== null && task.dueDate > this.today && this.isDueWithinWindow(task);
  }
}

/** Por prazo; as sem prazo por último. */
function byDueDate(first: Task, second: Task): number {
  return (first.dueDate ?? "9").localeCompare(second.dueDate ?? "9");
}
