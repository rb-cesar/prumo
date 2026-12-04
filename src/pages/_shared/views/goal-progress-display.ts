import { describeDay } from "../../../helpers/day-labels";
import { Money } from "../../../helpers/money";
import { type GoalProgress, GoalProgressService } from "../../../services/goal-progress.service";

/** Prazos a partir daqui são mostrados em meses; o dia do mês é 30,4 (como no artefato). */
const DAYS_FROM_WHICH_TIME_LEFT_IS_IN_MONTHS = 60;
const TENTHS_OF_DAY_IN_A_MONTH = 304;

/** Os textos de uma meta, usados pelas telas de metas e Hoje. */
export class GoalProgressDisplay {
  private readonly goalProgressService = new GoalProgressService();
  private readonly progress: GoalProgress;

  constructor(progress: GoalProgress) {
    this.progress = progress;
  }

  get percentText(): string {
    return `${Math.round(this.progress.ratio * 100)}%`;
  }

  /** "R$ 1.800,00 de R$ 5.000,00". */
  get savedText(): string {
    const saved = Money.ofCents(this.progress.savedInCents).format();
    return `${saved} de ${Money.ofCents(this.progress.goal.targetInCents).format()}`;
  }

  /** "vence hoje", "faltam 12 dias", "faltam 5 meses" ou "prazo vencido" (BR-M05). */
  timeLeftText(today: string): string {
    const days = this.daysLeft(today);
    if (days < 0) return "prazo vencido";
    if (days === 0) return "vence hoje";
    if (days < DAYS_FROM_WHICH_TIME_LEFT_IS_IN_MONTHS) {
      return `faltam ${days} ${days === 1 ? "dia" : "dias"}`;
    }
    return `faltam ${Math.round((days * 10) / TENTHS_OF_DAY_IN_A_MONTH)} meses`;
  }

  /** "até qua, 18 nov · faltam 5 dias", ou só "vence hoje". */
  dueText(today: string): string {
    if (this.daysLeft(today) === 0) return this.timeLeftText(today);
    const day = describeDay(this.progress.goal.dueDate, today).toLowerCase();
    return `até ${day} · ${this.timeLeftText(today)}`;
  }

  private daysLeft(today: string): number {
    return this.goalProgressService.daysLeft(this.progress.goal, today);
  }
}
