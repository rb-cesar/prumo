import { useState } from "react";
import {
  type ContributionRefusal,
  useContributeToGoalController,
  useCreateGoalController,
  useGoalListController,
  useRemoveGoalController,
} from "../../../../controllers/goal.controller";
import {
  type FinanceServices,
  useFinanceSnapshotController,
} from "../../../../controllers/transaction.controller";
import type { IdGenerator } from "../../../../helpers/ids";
import { Money } from "../../../../helpers/money";
import type { Clock } from "../../../../infra/clock";
import type { GoalHorizon, GoalRefusal } from "../../../../schemas/goal.schema";
import type { GoalService } from "../../../../services/goal.service";
import { GoalBoard, type GoalCardView } from "../views/goal-board";

export type GoalsPageDeps = FinanceServices & {
  goalService: GoalService;
  clock: Clock;
  generateId: IdGenerator;
};

export type GoalsScreenState =
  | { status: "loading" }
  | { status: "error"; reason: "data-unavailable" }
  | {
      status: "ready";
      horizon: GoalHorizon;
      cards: GoalCardView[];
    };

/** O que a pessoa preenche ao criar uma meta. */
export type NewGoalForm = {
  title: string;
  targetText: string;
  /** Opcional: vazio vale zero. */
  initialSavedText: string;
  /** `AAAA-MM-DD`. */
  dueDate: string;
};

export type SaveResult =
  | { ok: true }
  | {
      ok: false;
      reason:
        | GoalRefusal
        | ContributionRefusal
        | "target-not-a-number"
        | "initial-saved-not-a-number"
        | "amount-not-a-number";
    };

export function useGoalsPage({
  goalService,
  transactionService,
  envelopeService,
  openingBalanceService,
  clock,
  generateId,
}: GoalsPageDeps) {
  const financeServices = { transactionService, envelopeService, openingBalanceService };
  const [chosenHorizon, setChosenHorizon] = useState<GoalHorizon | null>(null);
  const today = clock.today();

  const goalsQuery = useGoalListController(goalService);
  const financeQuery = useFinanceSnapshotController(financeServices);
  const createGoal = useCreateGoalController(goalService);
  const contributeToGoal = useContributeToGoalController(goalService);
  const removeGoal = useRemoveGoalController(goalService);

  const state: GoalsScreenState = (() => {
    if (goalsQuery.isPending || financeQuery.isPending) return { status: "loading" } as const;
    if (goalsQuery.isError || financeQuery.isError) {
      return { status: "error", reason: "data-unavailable" } as const;
    }
    const board = new GoalBoard(goalsQuery.data, financeQuery.data.transactions, today);
    const horizon = chosenHorizon ?? board.initialHorizon;
    return { status: "ready", horizon, cards: board.toCardViews(horizon) } as const;
  })();

  return {
    state,
    today,
    controls: { selectHorizon: setChosenHorizon },
    actions: {
      /** Lê o que foi digitado; quem decide se a meta vale é o service. */
      async createGoal(form: NewGoalForm): Promise<SaveResult> {
        const targetInCents = Money.parse(form.targetText)?.cents ?? null;
        if (targetInCents === null) return { ok: false, reason: "target-not-a-number" };
        const initialSavedInCents =
          form.initialSavedText.trim() === ""
            ? 0
            : (Money.parse(form.initialSavedText)?.cents ?? null);
        if (initialSavedInCents === null)
          return { ok: false, reason: "initial-saved-not-a-number" };
        const outcome = await createGoal.mutateAsync({
          id: generateId(),
          title: form.title,
          targetInCents,
          initialSavedInCents,
          dueDate: form.dueDate,
        });
        return outcome.ok ? { ok: true } : { ok: false, reason: outcome.reason };
      },

      async contribute(goalId: string, amountText: string): Promise<SaveResult> {
        const amountInCents = Money.parse(amountText)?.cents ?? null;
        if (amountInCents === null) return { ok: false, reason: "amount-not-a-number" };
        const outcome = await contributeToGoal.mutateAsync({
          goalId,
          transactionId: generateId(),
          amountInCents,
        });
        return outcome.ok ? { ok: true } : { ok: false, reason: outcome.reason };
      },

      removeGoal: (goalId: string) => removeGoal.mutate(goalId),
    },
  };
}
