/*
 * O que as telas pedem à API sobre metas (ADR 0011).
 */

import {
  type ContributeToGoalRequest,
  contributeToGoalRequestSchema,
  type Goal,
  type GoalRefusal,
  goalSchema,
} from "@prumo/shared/schemas/goal.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { parseWith } from "../schemas/_schema.base";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";
import { financeKeys } from "./finance.queries";
import { historyKeys } from "./history.queries";

export const goalKeys = { all: ["goals"] as const };

export function useGoalQueries() {
  const { write, isWriting } = useWriteQueries();
  const goalsQuery = useQuery({
    queryKey: goalKeys.all,
    queryFn: async () => (await apiClient.goals.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });

  return {
    status: statusOf(goalsQuery),
    /** Todas as metas, já com as contas; `null` enquanto carrega ou se não carregou. */
    list: goalsQuery.data ?? null,
    isWriting,
    reload: () => void goalsQuery.refetch(),
    create: (goal: Goal) =>
      write<GoalRefusal>(
        () => apiClient.goals.$post({ json: parseWith(goalSchema, goal) }),
        goalKeys.all,
      ),
    contribute: (goalId: string, request: ContributeToGoalRequest) =>
      write<GoalRefusal>(
        () =>
          apiClient.goals[":goalId"].contributions.$post({
            param: { goalId },
            json: parseWith(contributeToGoalRequestSchema, request),
          }),
        goalKeys.all,
        // BR-M03: o aporte sai do saldo em conta.
        financeKeys.all,
        historyKeys.all,
      ),
    remove: (goalId: string) =>
      write<never>(() => apiClient.goals[":goalId"].$delete({ param: { goalId } }), goalKeys.all),
  };
}
