import { useState } from "react";
import {
  useCreateTaskController,
  useMoveTaskToBacklogController,
  usePullTaskController,
  useRemoveTaskController,
  useSettledTasksController,
} from "../../../../controllers/task.controller";
import { useTaskStageChangeController } from "../../../../controllers/task-stage-change.controller";
import type { FinanceServices } from "../../../../controllers/transaction.controller";
import type { IdGenerator } from "../../../../helpers/ids";
import { Money } from "../../../../helpers/money";
import type { Clock } from "../../../../infra/clock";
import type {
  MoneyDirection,
  Task,
  TaskPriority,
  TaskRefusal,
  TaskScope,
  TaskStage,
} from "../../../../schemas/task.schema";
import { CycleService } from "../../../../services/cycle.service";
import type { CycleSettlementService } from "../../../../services/cycle-settlement.service";
import type { TaskService } from "../../../../services/task.service";
import { type TaskFilter, TaskListService } from "../../../../services/task-list.service";
import type { TaskStageChangeService } from "../../../../services/task-stage-change.service";
import type { TaskRowView } from "../views/task-display";
import { TaskRows } from "../views/task-rows";

const cycleService = new CycleService();
const taskListService = new TaskListService();

export type TasksPageDeps = FinanceServices & {
  cycleSettlementService: CycleSettlementService;
  taskService: TaskService;
  taskStageChangeService: TaskStageChangeService;
  clock: Clock;
  generateId: IdGenerator;
};

export type TasksScreenState =
  | { status: "loading" }
  | { status: "error"; reason: "data-unavailable" }
  | {
      status: "ready";
      cycleLabel: string;
      scope: TaskScope;
      stage: TaskStage;
      filter: TaskFilter;
      counts: { cycle: number; backlog: number; todo: number; doing: number; done: number };
      rows: TaskRowView[];
    };

/** O que a pessoa preenche ao adicionar uma tarefa. */
export type NewTaskForm = {
  title: string;
  dueDate: string;
  /** O horário do dia, `HH:MM`; vazio se não há. */
  dueTime: string;
  priority: TaskPriority;
  placement: TaskScope;
  amountText: string;
  direction: MoneyDirection;
};

export type CreateTaskResult =
  | { ok: true }
  | { ok: false; reason: TaskRefusal | "amount-not-a-number" };

export function useTasksPage({
  cycleSettlementService,
  taskService,
  taskStageChangeService,
  transactionService,
  envelopeService,
  openingBalanceService,
  clock,
  generateId,
}: TasksPageDeps) {
  const stageChange = useTaskStageChangeController({
    taskStageChangeService,
    transactionService,
    envelopeService,
    openingBalanceService,
    generateId,
  });
  const [scope, setScope] = useState<TaskScope>("cycle");
  const [stage, setStage] = useState<TaskStage>("todo");
  const [filter, setFilter] = useState<TaskFilter>("all");

  const today = clock.today();
  const currentCycle = cycleService.containing(today);

  const tasksQuery = useSettledTasksController(cycleSettlementService);
  const createTask = useCreateTaskController(taskService);
  const pullTask = usePullTaskController(taskService);
  const moveTaskToBacklog = useMoveTaskToBacklogController(taskService);
  const removeTask = useRemoveTaskController(taskService);

  const allTasks = tasksQuery.data ?? [];
  const taskById = (taskId: string): Task | undefined =>
    allTasks.find((task) => task.id === taskId);

  function changeStage(taskId: string, wantedStage: (task: Task) => TaskStage): void {
    const task = taskById(taskId);
    if (task !== undefined) void stageChange.changeStage(task, wantedStage(task));
  }

  const state: TasksScreenState = (() => {
    if (tasksQuery.isPending) return { status: "loading" } as const;
    if (tasksQuery.isError) return { status: "error", reason: "data-unavailable" } as const;

    const inCycle = taskListService.inCycle(allTasks, currentCycle);
    const inBacklog = taskListService.inBacklog(allTasks);
    const shownTasks = scope === "cycle" ? taskListService.inStage(inCycle, stage) : inBacklog;

    return {
      status: "ready",
      cycleLabel: currentCycle.label,
      scope,
      stage,
      filter,
      counts: {
        cycle: inCycle.length,
        backlog: inBacklog.length,
        todo: taskListService.inStage(inCycle, "todo").length,
        doing: taskListService.inStage(inCycle, "doing").length,
        done: taskListService.inStage(inCycle, "done").length,
      },
      rows: new TaskRows(
        taskListService.inListOrder(taskListService.matching(shownTasks, filter)),
      ).toViews(today),
    } as const;
  })();

  return {
    state,
    today,
    taskById,
    /** A pergunta "lançar no financeiro?" quando se conclui uma tarefa com valor. */
    completion: {
      pending: stageChange.pending,
      choose: stageChange.confirm,
      cancel: stageChange.cancel,
    },
    controls: { setScope, setStage, setFilter },
    actions: {
      toggleDone: (taskId: string) =>
        changeStage(taskId, (task) => taskStageChangeService.toggledStage(task)),
      moveToStage: (taskId: string, wanted: TaskStage) => changeStage(taskId, () => wanted),
      pullToCycle: (taskId: string) => pullTask.mutate(taskId),
      moveToBacklog: (taskId: string) => moveTaskToBacklog.mutate(taskId),
      remove: (taskId: string) => removeTask.mutate(taskId),
      async create(form: NewTaskForm): Promise<CreateTaskResult> {
        const wantsMoney = form.amountText.trim() !== "";
        const typedInCents = Money.parse(form.amountText)?.cents ?? 0;
        // Tarefa com valor é sempre maior que zero.
        const amountInCents = wantsMoney && typedInCents > 0 ? typedInCents : null;
        if (wantsMoney && amountInCents === null)
          return { ok: false, reason: "amount-not-a-number" };

        const outcome = await createTask.mutateAsync({
          id: generateId(),
          title: form.title,
          priority: form.priority,
          dueDate: form.dueDate === "" ? null : form.dueDate,
          dueTime: form.dueTime === "" ? null : form.dueTime,
          placement: form.placement,
          money:
            amountInCents === null
              ? null
              : { amountInCents, direction: form.direction, envelopeId: null },
        });
        return outcome.ok ? { ok: true } : { ok: false, reason: outcome.reason };
      },
    },
  };
}
