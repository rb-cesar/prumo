import { describeDay } from "../../helpers/day-labels";
import { Money } from "../../helpers/money";
import { type GoalProgress, GoalProgressService } from "../../services/goal-progress.service";

/* Os textos de uma meta, usados pelas telas de metas e Hoje. */

/** Prazos a partir daqui são mostrados em meses; o dia do mês é 30,4 (como no artefato). */
const DAYS_FROM_WHICH_TIME_LEFT_IS_IN_MONTHS = 60;
const TENTHS_OF_DAY_IN_A_MONTH = 304;

const goalProgressService = new GoalProgressService();

export function goalPercentText(progress: GoalProgress): string {
  return `${Math.round(progress.ratio * 100)}%`;
}

/** "R$ 1.800,00 de R$ 5.000,00". */
export function goalSavedText(progress: GoalProgress): string {
  const saved = Money.ofCents(progress.savedInCents).format();
  return `${saved} de ${Money.ofCents(progress.goal.targetInCents).format()}`;
}

/** "vence hoje", "faltam 12 dias", "faltam 5 meses" ou "prazo vencido" (BR-M05). */
export function goalTimeLeftText(progress: GoalProgress, today: string): string {
  const days = goalProgressService.daysLeft(progress.goal, today);
  if (days < 0) return "prazo vencido";
  if (days === 0) return "vence hoje";
  if (days < DAYS_FROM_WHICH_TIME_LEFT_IS_IN_MONTHS) {
    return `faltam ${days} ${days === 1 ? "dia" : "dias"}`;
  }
  return `faltam ${Math.round((days * 10) / TENTHS_OF_DAY_IN_A_MONTH)} meses`;
}

/** "até qua, 18 nov · faltam 5 dias", ou só "vence hoje". */
export function goalDueText(progress: GoalProgress, today: string): string {
  const timeLeft = goalTimeLeftText(progress, today);
  if (goalProgressService.daysLeft(progress.goal, today) === 0) return timeLeft;
  const day = describeDay(progress.goal.dueDate, today).toLowerCase();
  return `até ${day} · ${timeLeft}`;
}
