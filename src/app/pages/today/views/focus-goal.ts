import type { Goal } from "../../../../schemas/goal.schema";
import type { Transaction } from "../../../../schemas/transaction.schema";
import { GoalListService } from "../../../../services/goal-list.service";
import type { GoalProgress } from "../../../../services/goal-progress.service";
import { GoalProgressDisplay } from "../../../shared/goal-progress-display";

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
  private readonly goalListService = new GoalListService();
  private readonly progresses: GoalProgress[];
  private readonly today: string;

  constructor(goals: Goal[], transactions: Transaction[], today: string) {
    this.progresses = this.goalListService.progressesOf(goals, transactions);
    this.today = today;
  }

  toView(): FocusGoalView {
    if (this.progresses.length === 0) return { status: "no-goals" };
    const nearest = this.goalListService.nextToComplete(this.progresses);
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
