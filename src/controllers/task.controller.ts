/*
 * O que as telas pedem sobre tarefas (ADR 0010): a lista já calculada e o que se faz com uma tarefa.
 */

import { useQuery } from "@tanstack/react-query";
import { SystemClock } from "../infra/system-clock";
import type { TaskRefusal } from "../schemas/task.schema";
import { AgendaService } from "../services/agenda.service";
import { CycleService } from "../services/cycle.service";
import { CycleSettlementService } from "../services/cycle-settlement.service";
import { CycleTallyService } from "../services/cycle-tally.service";
import { type TaskRequest, TaskService } from "../services/task.service";
import { type TaskChoice, TaskListService } from "../services/task-list.service";
import { useWriteController } from "./_controller.base";

export type { Agenda, DatedTask } from "../services/agenda.service";
export type { CycleProgress } from "../services/cycle-tally.service";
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
const cycleTallyService = new CycleTallyService();
const agendaService = new AgendaService();
const clock = new SystemClock();

/** Quem lê e quem grava usam as mesmas chaves. Todas caem junto quando `all` é invalidada. */
export const taskKeys = {
  all: ["tasks"] as const,
  /** As tarefas, os fechamentos e as revisões que a tela Histórico lê. */
  forHistory: ["tasks", "for-history"] as const,
};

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
    /** O que pede atenção hoje e o que vence na semana; `null` até carregar. */
    agenda: status === "ready" && tasks !== undefined ? agendaService.of(tasks, today) : null,
    /** O andamento do ciclo de hoje; `null` até carregar. */
    cycleProgress:
      status === "ready" && tasks !== undefined ? cycleTallyService.currentOf(tasks, today) : null,
    /** BR-F10: o que há a pagar e a receber; `null` enquanto carrega ou se não carregou. */
    payables:
      status === "ready" && tasks !== undefined ? taskListService.openWithMoney(tasks) : null,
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
