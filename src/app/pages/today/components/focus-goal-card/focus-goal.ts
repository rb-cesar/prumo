import {
  goalPercentText,
  goalSavedText,
  goalTimeLeftText,
} from "@/app/shared/goal-progress-display";
import type { Goal } from "@/schemas/goal.schema";
import type { Transaction } from "@/schemas/transaction.schema";
import { GoalListService } from "@/services/goal-list.service";
import { GoalProgressService } from "@/services/goal-progress.service";

const goalListService = new GoalListService();
const goalProgressService = new GoalProgressService();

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

/** O cartão da meta em foco (BR-M08). */
export function focusGoalView(
  goals: Goal[],
  transactions: Transaction[],
  today: string,
): FocusGoalView {
  const progresses = goalListService.progressesOf(goals, transactions);
  if (progresses.length === 0) return { status: "no-goals" };
  const nearest = goalListService.nextToComplete(progresses);
  if (nearest === null) return { status: "all-completed" };
  return {
    status: "in-focus",
    title: nearest.goal.title,
    percentText: goalPercentText(nearest),
    ratio: nearest.ratio,
    savedText: goalSavedText(nearest),
    timeLeftText: goalTimeLeftText(goalProgressService.daysLeft(nearest.goal, today)),
  };
}
