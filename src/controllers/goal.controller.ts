/*
 * Os hooks de metas: pedem ao service e deixam as consultas em dia.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FinanceRuleViolationReason } from "../domain/finance/finance-rule-violation";
import { handleError } from "../helpers/handle-error";
import { transactionsKeys } from "../repositories/transactions";
import type { GoalRefusal, NewGoalInput } from "../schemas/goal.schema";
import type { Contribution, GoalService } from "../services/goal.service";

export const goalKeys = { all: ["goals"] as const };

/** O aporte também pode ser recusado pelas regras do lançamento. */
export type ContributionRefusal = GoalRefusal | FinanceRuleViolationReason;

export function useGoalListController(goalService: GoalService) {
  return useQuery({ queryKey: goalKeys.all, queryFn: () => goalService.list() });
}

export function useCreateGoalController(goalService: GoalService) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewGoalInput) =>
      handleError<unknown, GoalRefusal>(() => goalService.create(input)),
    onSuccess: async (outcome) => {
      if (outcome.ok) await queryClient.invalidateQueries({ queryKey: goalKeys.all });
    },
  });
}

export function useContributeToGoalController(goalService: GoalService) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contribution: Contribution) =>
      handleError<void, ContributionRefusal>(() => goalService.contribute(contribution)),
    onSuccess: async (outcome) => {
      if (outcome.ok) await queryClient.invalidateQueries({ queryKey: transactionsKeys.all });
    },
  });
}

export function useRemoveGoalController(goalService: GoalService) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (goalId: string) => goalService.remove(goalId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: goalKeys.all }),
  });
}
