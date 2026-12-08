import {
  goalPercentText,
  goalSavedText,
  goalTimeLeftText,
} from "@/app/shared/goal-progress-display";
import type { GoalFocus } from "@/controllers/goal.controller";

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
export function focusGoalView(focus: GoalFocus): FocusGoalView {
  if (focus.status !== "in-focus") return focus;
  const { goal } = focus;
  return {
    status: "in-focus",
    title: goal.goal.title,
    percentText: goalPercentText(goal),
    ratio: goal.ratio,
    savedText: goalSavedText(goal),
    timeLeftText: goalTimeLeftText(goal.daysLeft),
  };
}
