import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { GoalResponse } from "@prumo/shared/schemas/goal.schema";

/* Os textos de uma meta, usados pelas telas de metas e Hoje. */

/** Prazos a partir daqui são mostrados em meses; o dia do mês é 30,4 (como no artefato). */
const DAYS_FROM_WHICH_TIME_LEFT_IS_IN_MONTHS = 60;
const TENTHS_OF_DAY_IN_A_MONTH = 304;

/** "37%". */
function toPercentText({ ratio }: Pick<GoalResponse, "ratio">): string {
  return `${Math.round(ratio * 100)}%`;
}

/** "R$ 1.800,00 de R$ 5.000,00". */
function toSavedText(goal: Pick<GoalResponse, "savedInCents" | "targetInCents">): string {
  const saved = Money.ofCents(goal.savedInCents).format();
  return `${saved} de ${Money.ofCents(goal.targetInCents).format()}`;
}

/** "vence hoje", "faltam 12 dias", "faltam 5 meses" ou "prazo vencido" (BR-M05). */
function toTimeLeftText({ daysLeft }: Pick<GoalResponse, "daysLeft">): string {
  if (daysLeft < 0) return "prazo vencido";
  if (daysLeft === 0) return "vence hoje";
  if (daysLeft < DAYS_FROM_WHICH_TIME_LEFT_IS_IN_MONTHS) {
    return `faltam ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}`;
  }
  return `faltam ${Math.round((daysLeft * 10) / TENTHS_OF_DAY_IN_A_MONTH)} meses`;
}

/** "até qua, 18 nov · faltam 5 dias", ou só "vence hoje". */
function toDueText(goal: Pick<GoalResponse, "dueDate" | "daysLeft">, today: string): string {
  const timeLeft = toTimeLeftText(goal);
  if (goal.daysLeft === 0) return timeLeft;
  return `até ${describeDay(goal.dueDate, today).toLowerCase()} · ${timeLeft}`;
}

export const goalMapper = { toPercentText, toSavedText, toTimeLeftText, toDueText };
