/*
 * O que as telas pedem à API sobre tarefas.
 */

import {
  type CreateTaskRequest,
  createTaskRequestSchema,
  type TaskPlacement,
  type TaskRefusal,
  type TaskStageRequest,
} from "@prumo/shared/schemas/task.schema";
import { useQuery } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import { apiClient, settleCycles } from "../infra/api-client";
import { parseWith } from "../schemas/_schema.base";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";
import { financeKeys } from "./finance.queries";
import { historyKeys } from "./history.queries";

export const taskKeys = { all: ["tasks"] as const };

export function useTaskQueries() {
  const { write, isWriting } = useWriteQueries();
  const boardQuery = useQuery({
    queryKey: taskKeys.all,
    // BR-T08 e BR-H08: os ciclos que acabaram são acertados antes da leitura.
    queryFn: async () => {
      await settleCycles();
      return (await apiClient.tasks.$get()).json();
    },
    staleTime: STALE_TIME_IN_MS,
  });
  const changed = [taskKeys.all, historyKeys.all];

  return {
    status: statusOf(boardQuery),
    /** `null` enquanto carrega ou se não carregou. */
    board: boardQuery.data ?? null,
    isWriting,
    reload: () => void boardQuery.refetch(),
    create: (task: CreateTaskRequest) =>
      write<TaskRefusal>(
        () => apiClient.tasks.$post({ json: parseWith(createTaskRequestSchema, task) }),
        ...changed,
      ),
    place: (taskId: string, placement: TaskPlacement) =>
      write<TaskRefusal>(
        () => apiClient.tasks[":taskId"].placement.$put({ param: { taskId }, json: { placement } }),
        ...changed,
      ),
    remove: (taskId: string) =>
      write<TaskRefusal>(
        () => apiClient.tasks[":taskId"].$delete({ param: { taskId } }),
        ...changed,
      ),
    /** BR-T03: o que concluir a tarefa lançaria; `completion` nulo se não há o que perguntar. */
    readCompletion: (taskId: string) =>
      handleError(async () =>
        (await apiClient.tasks[":taskId"].completion.$get({ param: { taskId } })).json(),
      ),
    /** Mudar a etapa também mexe no financeiro. */
    changeStage: (taskId: string, request: TaskStageRequest) =>
      write<TaskRefusal>(
        () => apiClient.tasks[":taskId"].stage.$put({ param: { taskId }, json: request }),
        ...changed,
        financeKeys.all,
      ),
  };
}
