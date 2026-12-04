import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AppActions } from "../../../actions/app-actions";
import type { CreateTask } from "../../../actions/tasks/task-actions";
import type { FinanceServices } from "../../../controllers/transaction.controller";
import { Cycle } from "../../../domain/tasks/cycle";
import type { MoneyDirection, Task, TaskPriority, TaskStage } from "../../../domain/tasks/task";
import { type TaskFilter, TaskList, type TaskScope } from "../../../domain/tasks/task-list";
import type { TaskRuleViolationReason } from "../../../domain/tasks/task-rule-violation";
import type { IdGenerator } from "../../../helpers/ids";
import { Money } from "../../../helpers/money";
import type { Clock } from "../../../infra/clock";
import type { CyclesRepository } from "../../../repositories/cycles";
import { type TasksRepository, tasksKeys } from "../../../repositories/tasks";
import { useCompleteTask } from "../../../shared/hooks/use-complete-task";
import { loadSettledTasks } from "../../../shared/queries/settle-ended-cycles";
import type { TaskRowView } from "../views/task-display";
import { TaskRows } from "../views/task-rows";

export type TasksPageDeps = FinanceServices & {
  actions: AppActions;
  cycles: CyclesRepository;
  tasks: TasksRepository;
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
  | { ok: false; reason: TaskRuleViolationReason | "amount-not-a-number" };

export function useTasksPage({
  actions: appActions,
  cycles: cyclesRepository,
  tasks: tasksRepository,
  transactionService,
  envelopeService,
  openingBalanceService,
  clock,
  generateId,
}: TasksPageDeps) {
  const queryClient = useQueryClient();
  const completeTask = useCompleteTask({
    actions: appActions,
    transactionService,
    envelopeService,
    openingBalanceService,
    generateId,
  });
  const [scope, setScope] = useState<TaskScope>("cycle");
  const [stage, setStage] = useState<TaskStage>("todo");
  const [filter, setFilter] = useState<TaskFilter>("all");

  const today = clock.today();
  const currentCycle = Cycle.containing(today);

  const tasksQuery = useQuery({
    queryKey: tasksKeys.all,
    queryFn: () =>
      loadSettledTasks(
        { tasks: tasksRepository, cycles: cyclesRepository },
        Cycle.containing(clock.today()),
      ),
  });

  const createTask = useMutation({
    mutationFn: (parameters: CreateTask["parameters"]) =>
      appActions.tasks.run("createTask", parameters),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKeys.all }),
  });
  const saveTask = useMutation({
    mutationFn: (task: Task) => tasksRepository.save(task),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKeys.all }),
  });
  const removeTask = useMutation({
    mutationFn: (taskId: string) => tasksRepository.remove(taskId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKeys.all }),
  });

  const allTasks = tasksQuery.data ?? [];
  const taskById = (taskId: string): Task | undefined =>
    allTasks.find((task) => task.id === taskId);

  function changeTask(taskId: string, change: (task: Task) => Task): void {
    const task = taskById(taskId);
    if (task !== undefined) saveTask.mutate(change(task));
  }

  function changeStage(taskId: string, wantedStage: (task: Task) => TaskStage): void {
    const task = taskById(taskId);
    if (task !== undefined) void completeTask.changeStage(task, wantedStage(task));
  }

  const state: TasksScreenState = (() => {
    if (tasksQuery.isPending) return { status: "loading" } as const;
    if (tasksQuery.isError) return { status: "error", reason: "data-unavailable" } as const;

    const inCycle = new TaskList(allTasks).inCycle(currentCycle);
    const inBacklog = new TaskList(allTasks).inBacklog();
    const shownTasks = scope === "cycle" ? inCycle.inStage(stage) : inBacklog;

    return {
      status: "ready",
      cycleLabel: currentCycle.label,
      scope,
      stage,
      filter,
      counts: {
        cycle: inCycle.count,
        backlog: inBacklog.count,
        todo: inCycle.inStage("todo").count,
        doing: inCycle.inStage("doing").count,
        done: inCycle.inStage("done").count,
      },
      rows: new TaskRows(shownTasks.matching(filter).inListOrder()).toViews(today),
    } as const;
  })();

  return {
    state,
    today,
    taskById,
    /** A pergunta "lançar no financeiro?" quando se conclui uma tarefa com valor. */
    completion: {
      pending: completeTask.pending,
      choose: completeTask.confirm,
      cancel: completeTask.cancel,
    },
    controls: { setScope, setStage, setFilter },
    actions: {
      toggleDone: (taskId: string) =>
        changeStage(taskId, (task) => (task.stage === "done" ? "todo" : "done")),
      moveToStage: (taskId: string, wanted: TaskStage) => changeStage(taskId, () => wanted),
      pullToCycle: (taskId: string) => changeTask(taskId, (task) => task.pullToCycle(currentCycle)),
      moveToBacklog: (taskId: string) => changeTask(taskId, (task) => task.moveToBacklog()),
      remove: (taskId: string) => removeTask.mutate(taskId),
      async create(form: NewTaskForm): Promise<CreateTaskResult> {
        const wantsMoney = form.amountText.trim() !== "";
        const typedInCents = Money.parse(form.amountText)?.cents ?? 0;
        // Tarefa com valor é sempre maior que zero.
        const amountInCents = wantsMoney && typedInCents > 0 ? typedInCents : null;
        if (wantsMoney && amountInCents === null)
          return { ok: false, reason: "amount-not-a-number" };

        const result = await createTask.mutateAsync({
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
        return result.ok ? { ok: true } : { ok: false, reason: result.reason };
      },
    },
  };
}
