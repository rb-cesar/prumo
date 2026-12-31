import type { RoutineWindow } from "@prumo/shared/schemas/routine.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";
import { taskKeys } from "./task.queries";

const routineKeys = { all: ["routine"] as const };

export function useRoutineQueries() {
  const { write, isWriting } = useWriteQueries();
  const routine = useQuery({
    queryKey: routineKeys.all,
    queryFn: async () => (await apiClient.routine.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });

  return {
    status: statusOf(routine),
    routine: routine.data ?? null,
    isRunning: isWriting,
    saveWindow: (changed: RoutineWindow) =>
      write(() => apiClient.routine.$put({ json: changed }), routineKeys.all),
    /** A rodada pode mudar tarefas. */
    runNow: () => write(() => apiClient.routine.run.$post(), routineKeys.all, taskKeys.all),
  };
}
