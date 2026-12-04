/*
 * Os hooks de metas: pedem ao service e deixam as consultas em dia.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import type { GoalRefusal, NewGoalInput } from "../schemas/goal.schema";
import type { TransactionRefusal } from "../schemas/transaction.schema";
import type { Contribution, GoalService } from "../services/goal.service";
import { transactionKeys } from "./transaction.controller";

export const goalKeys = { all: ["goals"] as const };

/** O aporte também pode ser recusado pelas regras do lançamento. */
export type ContributionRefusal = GoalRefusal | TransactionRefusal;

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
      if (outcome.ok) await queryClient.invalidateQueries({ queryKey: transactionKeys.all });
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
