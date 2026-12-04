/*
 * Os hooks de tarefas: pedem aos services e deixam as consultas em dia.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import type { TaskRefusal } from "../schemas/task.schema";
import type { CycleSettlementService } from "../services/cycle-settlement.service";
import type { TaskRequest, TaskService } from "../services/task.service";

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

/** BR-T08 e BR-H08: a leitura já vem com os ciclos que acabaram acertados. */
export function useSettledTasksController(cycleSettlementService: CycleSettlementService) {
  return useQuery({
    queryKey: taskKeys.all,
    queryFn: () => cycleSettlementService.settleEndedCycles(),
  });
}

/** As tarefas acertadas, para a tela Hoje. */
export function useTodayTasksController(cycleSettlementService: CycleSettlementService) {
  return useQuery({
    queryKey: taskKeys.forToday,
    queryFn: () => cycleSettlementService.settleEndedCycles(),
  });
}

/** As tarefas como estão guardadas, para a tela de finanças. */
export function useTaskListController(taskService: TaskService) {
  return useQuery({ queryKey: taskKeys.withMoney, queryFn: () => taskService.list() });
}

/** Um pedido que grava: a recusa volta como resultado; só o que deu certo atualiza as telas. */
function useTaskWriteController<Input, Reason extends string>(
  write: (input: Input) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => handleError<unknown, Reason>(() => write(input)),
    onSuccess: async (outcome) => {
      if (outcome.ok) await queryClient.invalidateQueries({ queryKey: taskKeys.all });
    },
  });
}

export function useCreateTaskController(taskService: TaskService) {
  return useTaskWriteController<TaskRequest, TaskRefusal>((request) =>
    taskService.createTask(request),
  );
}

export function useCreateTasksController(taskService: TaskService) {
  return useTaskWriteController<readonly TaskRequest[], TaskRefusal>((requests) =>
    taskService.createTasks(requests),
  );
}

export function usePullTaskController(taskService: TaskService) {
  return useTaskWriteController<string, TaskRefusal>((taskId) => taskService.pullToCycle(taskId));
}

export function useMoveTaskToBacklogController(taskService: TaskService) {
  return useTaskWriteController<string, TaskRefusal>((taskId) => taskService.moveToBacklog(taskId));
}

export function useRemoveTaskController(taskService: TaskService) {
  return useTaskWriteController<string, never>((taskId) => taskService.remove(taskId));
}
