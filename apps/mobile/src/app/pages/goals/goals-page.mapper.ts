import type { GoalHorizon, GoalListResponse } from "@prumo/shared/schemas/goal.schema";
import { type GoalCardView, goalCardMapper } from "@/app/pages/goals/components/goal-card";

export type GoalsPageView = { horizon: GoalHorizon; cards: GoalCardView[] };

/** As metas da aba escolhida; sem escolha, vale a que a API indicou (BR-M06). */
function toView(list: GoalListResponse, chosenHorizon: GoalHorizon | null): GoalsPageView {
  const horizon = chosenHorizon ?? list.initialHorizon;
  return {
    horizon,
    cards: list.goals
      .filter((goal) => goal.horizon === horizon)
      .map((goal) => goalCardMapper.toView(goal, list.today)),
  };
}

export const goalsPageMapper = { toView };
