import type { Goal } from "@prumo/shared/schemas/goal.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";

/** Quanto de uma meta já foi guardado. */
export type GoalProgress = {
  savedInCents: number;
  remainingInCents: number;
  isCompleted: boolean;
  /** De 0 a 1. */
  ratio: number;
};

/** A conta do guardado de uma meta. */
export class GoalProgressService {
  /**
   * BR-M02: valor inicial mais os aportes da meta. Recebe os aportes de todas as metas e separa os
   * dela; o guardado nunca é gravado.
   */
  of(goal: Goal, contributions: readonly Transaction[]): GoalProgress {
    const contributedInCents = contributions
      .filter(({ kind, goalId }) => kind === "saving" && goalId === goal.id)
      .reduce((total, contribution) => total + contribution.amountInCents, 0);
    const savedInCents = goal.initialSavedInCents + contributedInCents;
    return {
      savedInCents,
      remainingInCents: Math.max(0, goal.targetInCents - savedInCents),
      isCompleted: savedInCents >= goal.targetInCents,
      ratio: Math.min(1, savedInCents / goal.targetInCents),
    };
  }
}
