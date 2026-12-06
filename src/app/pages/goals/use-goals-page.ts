import { useState } from "react";
import { goalDueText, goalPercentText, goalSavedText } from "@/app/shared/goal-progress-display";
import { useServicesController } from "@/controllers/_controller.context";
import { useGoalListController } from "@/controllers/goal.controller";
import { useFinanceSnapshotController } from "@/controllers/transaction.controller";
import { Money } from "@/helpers/money";
import type { Goal, GoalHorizon } from "@/schemas/goal.schema";
import type { Transaction } from "@/schemas/transaction.schema";
import { GoalListService } from "@/services/goal-list.service";
import { type GoalProgress, GoalProgressService } from "@/services/goal-progress.service";
import { type PaceSuggestion, RequiredPaceService } from "@/services/required-pace.service";

const goalListService = new GoalListService();
const goalProgressService = new GoalProgressService();
const requiredPaceService = new RequiredPaceService();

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

function goalCardView(progress: GoalProgress, today: string): GoalCardView {
  const pace = requiredPaceService.suggestionFor(
    progress.remainingInCents,
    goalProgressService.daysLeft(progress.goal, today),
  );
  return {
    id: progress.goal.id,
    title: progress.goal.title,
    dueText: goalDueText(progress, today),
    percentText: goalPercentText(progress),
    ratio: progress.ratio,
    isCompleted: progress.isCompleted,
    savedText: goalSavedText(progress),
    paceText: paceText(pace),
  };
}

/** A aba que abre (ou a escolhida) e os cartões dela, com o prazo mais próximo primeiro. */
export function goalsPageView(
  goals: Goal[],
  transactions: Transaction[],
  today: string,
  chosenHorizon: GoalHorizon | null,
): GoalsPageView {
  const progresses = goalListService.progressesOf(goals, transactions);
  const horizon = chosenHorizon ?? goalListService.initialHorizon(progresses, today);
  return {
    horizon,
    cards: goalListService
      .ofHorizon(progresses, horizon, today)
      .map((progress) => goalCardView(progress, today)),
  };
}

export function useGoalsPage() {
  const services = useServicesController();
  const goalsQuery = useGoalListController(services.goalService);
  const financeQuery = useFinanceSnapshotController(services);
  const [chosenHorizon, setChosenHorizon] = useState<GoalHorizon | null>(null);
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [isNewGoalOpen, setIsNewGoalOpen] = useState(false);

  const isPending = goalsQuery.isPending || financeQuery.isPending;
  const isError = goalsQuery.isError || financeQuery.isError;
  const status = isPending ? "loading" : isError ? "error" : "ready";

  return {
    state: { status, expandedGoalId, isNewGoalOpen },
    /** `null` enquanto carrega ou se não carregou. */
    view:
      status === "ready" && goalsQuery.data !== undefined && financeQuery.data !== undefined
        ? goalsPageView(
            goalsQuery.data,
            financeQuery.data.transactions,
            services.clock.today(),
            chosenHorizon,
          )
        : null,
    controls: {
      selectHorizon: setChosenHorizon,
      toggleGoal: (goalId: string) =>
        setExpandedGoalId((current) => (current === goalId ? null : goalId)),
      openNewGoal: () => setIsNewGoalOpen(true),
      closeNewGoal: () => setIsNewGoalOpen(false),
    },
  };
}
