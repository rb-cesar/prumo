import { Money } from "../../../domain/finance/money";
import { Agenda } from "../../../domain/tasks/agenda";
import type { MoneyDirection, Task, TaskStage } from "../../../domain/tasks/task";
import { describeDay } from "../../../shared/day-labels";
import { TaskChips, type TaskChipView } from "../../../shared/tasks/task-chips";

export type ChipView = TaskChipView;

/** A linha de "Para hoje": a pendência com círculo para concluir. */
export type FocusRowView = {
  id: string;
  title: string;
  stage: TaskStage;
  chips: ChipView[];
  money: { amountText: string; label: string; direction: MoneyDirection } | null;
};

/** A linha de "Próximos 7 dias": só leitura. */
export type UpcomingRowView = {
  id: string;
  title: string;
  dayText: string;
  /** Com sinal "+" nas entradas; `null` quando a pendência não tem valor. */
  amountText: string | null;
  direction: MoneyDirection | null;
};

/** As linhas que a tela Hoje desenha a partir da agenda. Imutável. */
export class TodayAgenda {
  private readonly agenda: Agenda;
  private readonly today: string;

  constructor(tasks: readonly Task[], today: string) {
    this.agenda = new Agenda(tasks, today);
    this.today = today;
  }

  toFocusRowViews(): FocusRowView[] {
    return this.agenda.focusTasks.map((task) => ({
      id: task.id,
      title: task.title,
      stage: task.stage,
      chips: new TaskChips(task).toViews(this.today),
      money: this.focusMoneyOf(task),
    }));
  }

  toUpcomingRowViews(): UpcomingRowView[] {
    return this.agenda.upcomingTasks.map((task) => ({
      id: task.id,
      title: task.title,
      dayText: task.dueDate === null ? "" : describeDay(task.dueDate, this.today),
      amountText: this.signedAmountOf(task),
      direction: task.money?.direction ?? null,
    }));
  }

  /** "R$ 399", o que há a pagar nos próximos dias. */
  get dueSoonText(): string {
    return Money.ofCents(this.agenda.amountDueSoonInCents).formatWhole();
  }

  private focusMoneyOf(task: Task): FocusRowView["money"] {
    if (task.money === null) return null;
    return {
      amountText: Money.ofCents(task.money.amountInCents).format(),
      label: task.money.direction === "income" ? "a receber" : "a pagar",
      direction: task.money.direction,
    };
  }

  private signedAmountOf(task: Task): string | null {
    if (task.money === null) return null;
    const amountText = Money.ofCents(task.money.amountInCents).format();
    return task.money.direction === "income" ? `+${amountText}` : amountText;
  }
}
