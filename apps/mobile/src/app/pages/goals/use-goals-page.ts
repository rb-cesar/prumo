import type { GoalHorizon } from "@prumo/shared/schemas/goal.schema";
import { useState } from "react";
import { useGoalQueries } from "@/queries/goal.queries";
import { goalsPageMapper } from "./goals-page.mapper";

export function useGoalsPage() {
  const [chosenHorizon, setChosenHorizon] = useState<GoalHorizon | null>(null);
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [isNewGoalOpen, setIsNewGoalOpen] = useState(false);
  const goals = useGoalQueries();

  return {
    state: { status: goals.status, expandedGoalId, isNewGoalOpen },
    /** `null` enquanto carrega ou se não carregou. */
    view: goals.list === null ? null : goalsPageMapper.toView(goals.list, chosenHorizon),
    controls: {
      selectHorizon: setChosenHorizon,
      toggleGoal: (goalId: string) =>
        setExpandedGoalId((current) => (current === goalId ? null : goalId)),
      openNewGoal: () => setIsNewGoalOpen(true),
      closeNewGoal: () => setIsNewGoalOpen(false),
      reload: goals.reload,
    },
  };
}
