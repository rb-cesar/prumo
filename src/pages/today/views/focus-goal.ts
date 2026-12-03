import type { Transaction } from "../../../domain/finance/transaction";
import type { Goal } from "../../../domain/goals/goal";
import { GoalList } from "../../../domain/goals/goal-list";
import { GoalProgressDisplay } from "../../../shared/views/goal-progress-display";

/** O que o cartão "Meta em foco" mostra. */
export type FocusGoalView =
  | { status: "no-goals" }
  | { status: "all-completed" }
  | {
      status: "in-focus";
      title: string;
      /** "37%". */
      percentText: string;
      /** De 0 a 1, para a barra. */
      ratio: number;
      /** "R$ 1.800,00 de R$ 5.000,00". */
      savedText: string;
      /** "faltam 12 dias". */
      timeLeftText: string;
    };

/** O cartão da meta em foco (BR-M08). Imutável. */
export class FocusGoal {
  private readonly goals: GoalList;
  private readonly today: string;

  constructor(goals: Goal[], transactions: Transaction[], today: string) {
    this.goals = new GoalList(goals, transactions);
    this.today = today;
  }

  toView(): FocusGoalView {
    if (this.goals.count === 0) return { status: "no-goals" };
    const nearest = this.goals.nextToComplete;
    if (nearest === null) return { status: "all-completed" };
    const display = new GoalProgressDisplay(nearest);
    return {
      status: "in-focus",
      title: nearest.goal.title,
      percentText: display.percentText,
      ratio: nearest.ratio,
      savedText: display.savedText,
      timeLeftText: display.timeLeftText(this.today),
    };
  }
}
