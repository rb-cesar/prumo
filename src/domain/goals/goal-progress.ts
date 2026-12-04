import { daysBetween } from "../../helpers/iso-date";
import type { Transaction } from "../finance/transaction";
import type { Goal } from "./goal";

/**
 * Quanto de uma meta já foi guardado (BR-M02): valor inicial mais os aportes dela. Recebe todos os
 * lançamentos e separa os aportes desta meta; o guardado nunca é gravado. Imutável.
 */
export class GoalProgress {
  readonly goal: Goal;
  readonly savedInCents: number;

  constructor(goal: Goal, transactions: Transaction[]) {
    this.goal = goal;
    const contributionsInCents = transactions
      .filter((transaction) => transaction.kind === "saving" && transaction.goalId === goal.id)
      .reduce((total, transaction) => total + transaction.amountInCents, 0);
    this.savedInCents = goal.initialSavedInCents + contributionsInCents;
  }

  get remainingInCents(): number {
    return Math.max(0, this.goal.targetInCents - this.savedInCents);
  }

  get isCompleted(): boolean {
    return this.savedInCents >= this.goal.targetInCents;
  }

  /** De 0 a 1. */
  get ratio(): number {
    return Math.min(1, this.savedInCents / this.goal.targetInCents);
  }

  /** Dias de hoje até o prazo; negativo se já venceu. */
  daysLeft(today: string): number {
    return daysBetween(today, this.goal.dueDate);
  }
}
