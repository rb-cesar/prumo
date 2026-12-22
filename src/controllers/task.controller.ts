/*
 * O que as telas pedem sobre tarefas (ADR 0010): as listas já prontas e o que se faz com uma tarefa.
 */

import { queryOptions, useQuery } from "@tanstack/react-query";
import { SystemClock } from "../infra/system-clock";
import type { TaskRefusal } from "../schemas/task.schema";
import { type TaskEdit, type TaskRequest, TaskService } from "../services/task.service";
import { TaskHistoryService } from "../services/task-history.service";
import { type TaskFilter, TaskListService } from "../services/task-list.service";
import { useWriteController } from "./_controller.base";

export type { TaskEdit, TaskRequest } from "../services/task.service";
export type { DatedTask, TaskFilter } from "../services/task-list.service";

const taskService = new TaskService();
const taskListService = new TaskListService();
const taskHistoryService = new TaskHistoryService();
const clock = new SystemClock();

/** Quem lê e quem grava usam as mesmas chaves. Todas caem junto quando `all` é invalidada. */
export const taskKeys = {
  all: ["tasks"] as const,
  list: ["tasks", "list"] as const,
  history: (taskId: string) => ["tasks", "history", taskId] as const,
};

/** Todas as tarefas. Milestones, finanças e chat leem a mesma consulta. */
export function tasksQuery() {
  return queryOptions({ queryKey: taskKeys.list, queryFn: () => taskService.list() });
}

export function useTaskController() {
  const write = useWriteController();
  const query = useQuery(tasksQuery());
  const today = clock.today();
  const tasks = query.data ?? [];

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "ready",
    today,
    /** Com prazo de hoje ou vencido. */
    todayTasks: taskListService.forToday(tasks, today),
    matching: (filter: TaskFilter) => taskListService.matching(tasks, filter, today),
    /** `null` se a tarefa não existe ou ainda não carregou. */
    detailOf: (taskId: string) => taskListService.detailOf(tasks, taskId, today),
    create: (request: TaskRequest) =>
      write<TaskRefusal>(() => taskService.createTask(request), taskKeys.all),
    edit: (taskId: string, edit: TaskEdit) =>
      write<TaskRefusal>(() => taskService.editTask(taskId, edit), taskKeys.all),
    close: (taskId: string) =>
      write<TaskRefusal>(() => taskService.closeTask(taskId), taskKeys.all),
    reopen: (taskId: string) =>
      write<TaskRefusal>(() => taskService.reopenTask(taskId), taskKeys.all),
    remove: (taskId: string) =>
      write<TaskRefusal>(() => taskService.removeTask(taskId), taskKeys.all),
  } as const;
}

/** O que aconteceu com uma tarefa, do mais novo para o mais antigo. */
export function useTaskHistoryController(taskId: string) {
  const query = useQuery({
    queryKey: taskKeys.history(taskId),
    queryFn: () => taskHistoryService.of(taskId),
  });
  return { events: query.data ?? [] };
}
