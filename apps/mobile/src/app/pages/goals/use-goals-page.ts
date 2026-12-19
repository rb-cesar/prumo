import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { goalDueText, goalPercentText, goalSavedText } from "@/app/shared/goal-progress-display";
import {
  type GoalBoard,
  type GoalSummary,
  type PaceSuggestion,
  useGoalController,
} from "@/controllers/goal.controller";
import type { GoalHorizon } from "@/schemas/goal.schema";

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

export type GoalsPageView = { horizon: GoalHorizon; cards: GoalCardView[] };

/** "R$ 70 por semana" ou "R$ 1.000 por mês"; `null` quando já não falta nada. */
export function paceText(suggestion: PaceSuggestion | null): string | null {
  if (suggestion === null) return null;
  const amountText = Money.ofCents(suggestion.amountInCents).formatWhole();
  return `${amountText} ${PERIOD_TEXTS[suggestion.period]}`;
}

function goalCardView(summary: GoalSummary, today: string): GoalCardView {
  return {
    id: summary.goal.id,
    title: summary.goal.title,
    dueText: goalDueText(summary, today),
    percentText: goalPercentText(summary),
    ratio: summary.ratio,
    isCompleted: summary.isCompleted,
    savedText: goalSavedText(summary),
    paceText: paceText(summary.pace),
  };
}

export function goalsPageView({ today, horizon, goals }: GoalBoard): GoalsPageView {
  return { horizon, cards: goals.map((summary) => goalCardView(summary, today)) };
}

export function useGoalsPage() {
  const [chosenHorizon, setChosenHorizon] = useState<GoalHorizon | null>(null);
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [isNewGoalOpen, setIsNewGoalOpen] = useState(false);
  const goals = useGoalController(chosenHorizon);

  return {
    state: { status: goals.status, expandedGoalId, isNewGoalOpen },
    /** `null` enquanto carrega ou se não carregou. */
    view: goals.board === null ? null : goalsPageView(goals.board),
    controls: {
      selectHorizon: setChosenHorizon,
      toggleGoal: (goalId: string) =>
        setExpandedGoalId((current) => (current === goalId ? null : goalId)),
      openNewGoal: () => setIsNewGoalOpen(true),
      closeNewGoal: () => setIsNewGoalOpen(false),
    },
  };
}
