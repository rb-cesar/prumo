/*
 * O que as telas pedem à API sobre tarefas. A lista já vem ordenada e com o atraso; aqui só se escolhe
 * o que cada tela mostra.
 */

import {
  type CreateTaskRequest,
  createTaskRequestSchema,
  type EditTaskRequest,
  editTaskRequestSchema,
  type ListedTask,
  type TaskRefusal,
} from "@prumo/shared/schemas/task.schema";
import { queryOptions, useQuery } from "@tanstack/react-query";
import type { z } from "zod";
import { localToday } from "../helpers/local-today";
import { parseWith } from "../helpers/parse-with";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";

export const taskKeys = {
  all: ["tasks"] as const,
  list: ["tasks", "list"] as const,
  history: (taskId: string) => ["tasks", "history", taskId] as const,
};

/** Fechar, pagar ou mudar uma tarefa muda o que os milestones somam. */
const CHANGED = [taskKeys.all, ["milestones"]] as const;

export type TaskFilter = "open" | "closed" | "money";

const MATCHES: Record<TaskFilter, (task: ListedTask) => boolean> = {
  open: (task) => task.status === "open",
  closed: (task) => task.status === "closed",
  money: (task) => task.money !== null,
};

/** Todas as tarefas. A conversa, Tarefas e o milestone leem a mesma consulta. */
function tasksQuery() {
  return queryOptions({
    queryKey: taskKeys.list,
    queryFn: async () => (await apiClient.tasks.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
}

export function useTaskQueries() {
  const { write, isWriting } = useWriteQueries();
  const query = useQuery(tasksQuery());
  const tasks = query.data?.tasks ?? [];
  const writeTask = (work: () => Promise<unknown>) => write<TaskRefusal>(work, ...CHANGED);
  const changeStatus = (taskId: string, status: "open" | "closed") =>
    writeTask(() =>
      apiClient.tasks[":taskId"].status.$put({ param: { taskId }, json: { status } }),
    );

  return {
    status: statusOf(query),
    /** O dia em que a API fez as contas; antes de carregar, o do aparelho. */
    today: query.data?.today ?? localToday(),
    all: tasks,
    matching: (filter: TaskFilter) => tasks.filter(MATCHES[filter]),
    ofMilestone: (milestoneId: string) => tasks.filter((task) => task.milestoneId === milestoneId),
    /** `null` se a tarefa não existe ou ainda não carregou. */
    detailOf: (taskId: string) => tasks.find((task) => task.id === taskId) ?? null,
    isWriting,
    reload: () => void query.refetch(),
    create: (request: z.input<typeof createTaskRequestSchema>) =>
      writeTask(() =>
        apiClient.tasks.$post({
          json: parseWith(createTaskRequestSchema, request) as CreateTaskRequest,
        }),
      ),
    edit: (taskId: string, request: EditTaskRequest) =>
      writeTask(() =>
        apiClient.tasks[":taskId"].$patch({
          param: { taskId },
          json: parseWith(editTaskRequestSchema, request),
        }),
      ),
    close: (taskId: string) => changeStatus(taskId, "closed"),
    reopen: (taskId: string) => changeStatus(taskId, "open"),
    remove: (taskId: string) =>
      writeTask(() => apiClient.tasks[":taskId"].$delete({ param: { taskId } })),
  };
}
