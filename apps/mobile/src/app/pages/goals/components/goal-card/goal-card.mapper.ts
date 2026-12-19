import { Money } from "@prumo/shared/helpers/money";
import type {
  ContributeToGoalRequest,
  GoalResponse,
  PaceSuggestion,
} from "@prumo/shared/schemas/goal.schema";
import { goalMapper } from "@/app/shared/goal.mapper";

const PERIOD_TEXTS = { week: "por semana", month: "por mês" } as const;

/** O que a tela desenha de uma meta. */
export type GoalCardView = {
  id: string;
  title: string;
  /** "até qua, 18 nov · faltam 5 dias". */
  dueText: string;
  /** "37%". */
  percentText: string;
  /** De 0 a 1, para a barra. */
  ratio: number;
  isCompleted: boolean;
  /** "R$ 1.800,00 de R$ 5.000,00". */
  savedText: string;
  /** "R$ 70 por semana"; `null` quando a meta já está concluída. */
  paceText: string | null;
};

export type ContributionForm = { transactionId: string; amountText: string };

function toPaceText(pace: PaceSuggestion | null): string | null {
  if (pace === null) return null;
  return `${Money.ofCents(pace.amountInCents).formatWhole()} ${PERIOD_TEXTS[pace.period]}`;
}

function toView(goal: GoalResponse, today: string): GoalCardView {
  return {
    id: goal.id,
    title: goal.title,
    dueText: goalMapper.toDueText(goal, today),
    percentText: goalMapper.toPercentText(goal),
    ratio: goal.ratio,
    isCompleted: goal.isCompleted,
    savedText: goalMapper.toSavedText(goal),
    paceText: toPaceText(goal.pace),
  };
}

/** Um valor que não se lê vira `NaN`, e o schema o recusa. */
function toRequest(form: ContributionForm): ContributeToGoalRequest {
  return {
    transactionId: form.transactionId,
    amountInCents: Money.parse(form.amountText)?.cents ?? Number.NaN,
  };
}

export const goalCardMapper = { toView, toRequest };
