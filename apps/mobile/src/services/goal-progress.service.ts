import { daysBetween } from "@prumo/shared/helpers/iso-date";
import type { Goal } from "../schemas/goal.schema";
import type { Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";

/** Quanto de uma meta já foi guardado. */
export type GoalProgress = Readonly<{
  goal: Goal;
  savedInCents: number;
  remainingInCents: number;
  isCompleted: boolean;
  /** De 0 a 1. */
  ratio: number;
}>;

/** A conta do guardado e do prazo de uma meta. */
export class GoalProgressService extends ServiceBase {
  /**
   * BR-M02: valor inicial mais os aportes da meta. Recebe todos os lançamentos e separa os aportes
   * dela; o guardado nunca é gravado.
   */
  of(goal: Goal, transactions: readonly Transaction[]): GoalProgress {
    const contributionsInCents = transactions
      .filter((transaction) => transaction.kind === "saving" && transaction.goalId === goal.id)
      .reduce((total, transaction) => total + transaction.amountInCents, 0);
    const savedInCents = goal.initialSavedInCents + contributionsInCents;
    return {
      goal,
      savedInCents,
      remainingInCents: Math.max(0, goal.targetInCents - savedInCents),
      isCompleted: savedInCents >= goal.targetInCents,
      ratio: Math.min(1, savedInCents / goal.targetInCents),
    };
  }

  /** Dias de hoje até o prazo; negativo se já venceu. */
  daysLeft(goal: Goal, today: string): number {
    return daysBetween(today, goal.dueDate);
  }
}
