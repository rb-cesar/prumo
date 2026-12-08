/*
 * O que as telas pedem sobre tarefas (ADR 0010): a lista já calculada e o que se faz com uma tarefa.
 */

import { useQuery } from "@tanstack/react-query";
import { SystemClock } from "../infra/system-clock";
import type { TaskRefusal } from "../schemas/task.schema";
import { CycleService } from "../services/cycle.service";
import { CycleSettlementService } from "../services/cycle-settlement.service";
import { type TaskRequest, TaskService } from "../services/task.service";
import { type TaskChoice, TaskListService } from "../services/task-list.service";
import { useWriteController } from "./_controller.base";

export type { DatedTask } from "../services/agenda.service";
export type {
  TaskBoard,
  TaskChoice,
  TaskDetail,
  TaskFilter,
} from "../services/task-list.service";

const taskService = new TaskService();
const taskListService = new TaskListService();
const cycleSettlementService = new CycleSettlementService();
const cycleService = new CycleService();
const clock = new SystemClock();

/** Quem lê e quem grava usam as mesmas chaves. Todas caem junto quando `all` é invalidada. */
export const taskKeys = {
  all: ["tasks"] as const,
  /** As tarefas que a tela de finanças lê. */
  withMoney: ["tasks", "with-money"] as const,
  /** As tarefas que a tela Hoje lê. */
  forToday: ["tasks", "for-today"] as const,
  /** As tarefas, os fechamentos e as revisões que a tela Histórico lê. */
  forHistory: ["tasks", "for-history"] as const,
};

/** As tarefas acertadas, para a tela Hoje, que ainda passa o service. */
export function useTodayTasksController(service: CycleSettlementService) {
  return useQuery({ queryKey: taskKeys.forToday, queryFn: () => service.settleEndedCycles() });
}

/** As tarefas como estão guardadas, para a tela de finanças, que ainda passa o service. */
export function useTaskListController(service: TaskService) {
  return useQuery({ queryKey: taskKeys.withMoney, queryFn: () => service.list() });
}

const FIRST_CHOICE: TaskChoice = { scope: "cycle", stage: "todo", filter: "all" };

/** `choice` é o que a pessoa escolheu ver na lista. */
export function useTaskController(choice: TaskChoice = FIRST_CHOICE) {
  const write = useWriteController();
  // BR-T08 e BR-H08: a leitura já vem com os ciclos que acabaram acertados.
  const tasksQuery = useQuery({
    queryKey: taskKeys.all,
    queryFn: () => cycleSettlementService.settleEndedCycles(),
  });

  const status = tasksQuery.isPending ? "loading" : tasksQuery.isError ? "error" : "ready";
  const today = clock.today();
  const tasks = tasksQuery.data;

  return {
    status,
    today,
    /** O ciclo de hoje: "8 a 14 nov". */
    cycleLabel: cycleService.containing(today).label,
    /** `null` enquanto carrega ou se não carregou. */
    board:
      status === "ready" && tasks !== undefined
        ? taskListService.boardOf(tasks, today, choice)
        : null,
    /** `null` se a tarefa não existe ou ainda não carregou. */
    detailOf: (taskId: string) =>
      tasks === undefined ? null : taskListService.detailOf(tasks, taskId, today),
    create: (request: TaskRequest) =>
      write<TaskRefusal>(() => taskService.createTask(request), taskKeys.all),
    pullToCycle: (taskId: string) =>
      write<TaskRefusal>(() => taskService.pullToCycle(taskId), taskKeys.all),
    moveToBacklog: (taskId: string) =>
      write<TaskRefusal>(() => taskService.moveToBacklog(taskId), taskKeys.all),
    remove: (taskId: string) => write<never>(() => taskService.remove(taskId), taskKeys.all),
  };
}
