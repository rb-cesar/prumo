import type { GoalFocus } from "@prumo/shared/schemas/goal.schema";
import { goalMapper } from "@/app/shared/goal.mapper";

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
function toView(focus: GoalFocus): FocusGoalView {
  if (focus.status !== "in-focus") return focus;
  const { goal } = focus;
  return {
    status: "in-focus",
    title: goal.title,
    percentText: goalMapper.toPercentText(goal),
    ratio: goal.ratio,
    savedText: goalMapper.toSavedText(goal),
    timeLeftText: goalMapper.toTimeLeftText(goal),
  };
}

export const focusGoalCardMapper = { toView };
