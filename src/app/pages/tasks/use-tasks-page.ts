import { useState } from "react";
import { type TaskChipView, taskChips } from "@/app/shared/task-chips";
import { useServicesController } from "@/controllers/_controller.context";
import { usePullTaskController, useSettledTasksController } from "@/controllers/task.controller";
import { useTaskStageChangeController } from "@/controllers/task-stage-change.controller";
import { Money } from "@/helpers/money";
import type { MoneyDirection, Task, TaskScope, TaskStage } from "@/schemas/task.schema";
import { CycleService } from "@/services/cycle.service";
import { type TaskFilter, TaskListService } from "@/services/task-list.service";

const cycleService = new CycleService();
const taskListService = new TaskListService();

export type TaskRowView = {
  id: string;
  title: string;
  stage: TaskStage;
  isDone: boolean;
  chips: TaskChipView[];
  money: { amountText: string; label: string; direction: MoneyDirection } | null;
};

export type TasksPageView = {
  /** "8 a 14 nov" */
  cycleLabel: string;
  counts: { cycle: number; backlog: number; todo: number; doing: number; done: number };
  rows: TaskRowView[];
  /** O que dizer quando não há linhas. */
  emptyText: { title: string; hint: string };
};

/** A folha aberta por cima da lista. */
export type OpenSheet = { kind: "add" } | { kind: "detail"; taskId: string } | null;

const EMPTY_TEXTS: Record<TaskStage | "backlog", TasksPageView["emptyText"]> = {
  todo: {
    title: "Nada a fazer neste filtro",
    hint: "Puxe algo do backlog ou adicione uma tarefa com o botão +.",
  },
  doing: { title: "Nada em andamento", hint: "Abra uma tarefa e mude a etapa para Fazendo." },
  done: { title: "Nada concluído ainda", hint: "Toque no círculo de uma tarefa para concluir." },
  backlog: { title: "Backlog vazio", hint: "Nenhuma tarefa com esse filtro." },
};

function moneyLabel(direction: MoneyDirection, isDone: boolean): string {
  if (direction === "income") return isDone ? "recebido" : "a receber";
  return isDone ? "pago" : "a pagar";
}

/** Tudo o que a linha de uma tarefa mostra. A linha só desenha. */
export function taskRowView(task: Task, today: string): TaskRowView {
  const isDone = task.stage === "done";
  return {
    id: task.id,
    title: task.title,
    stage: task.stage,
    isDone,
    // Prazo e prioridade só aparecem enquanto a tarefa está aberta.
    chips: isDone ? [] : taskChips(task, today),
    money:
      task.money === null
        ? null
        : {
            amountText: Money.ofCents(task.money.amountInCents).format(),
            label: moneyLabel(task.money.direction, isDone),
            direction: task.money.direction,
          },
  };
}

export function useTasksPage() {
  const services = useServicesController();
  const stageChange = useTaskStageChangeController(services);
  const pullTask = usePullTaskController(services.taskService);
  const tasksQuery = useSettledTasksController(services.cycleSettlementService);
  const [scope, setScope] = useState<TaskScope>("cycle");
  const [stage, setStage] = useState<TaskStage>("todo");
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);

  const today = services.clock.today();
  const status = tasksQuery.isPending ? "loading" : tasksQuery.isError ? "error" : "ready";
  const allTasks = tasksQuery.data ?? [];

  function buildView(): TasksPageView {
    const currentCycle = cycleService.containing(today);
    const inCycle = taskListService.inCycle(allTasks, currentCycle);
    const inBacklog = taskListService.inBacklog(allTasks);
    const shownTasks = scope === "cycle" ? taskListService.inStage(inCycle, stage) : inBacklog;
    const listed = taskListService.inListOrder(taskListService.matching(shownTasks, filter));
    return {
      cycleLabel: currentCycle.label,
      counts: {
        cycle: inCycle.length,
        backlog: inBacklog.length,
        todo: taskListService.inStage(inCycle, "todo").length,
        doing: taskListService.inStage(inCycle, "doing").length,
        done: taskListService.inStage(inCycle, "done").length,
      },
      rows: listed.map((task) => taskRowView(task, today)),
      emptyText: EMPTY_TEXTS[scope === "backlog" ? "backlog" : stage],
    };
  }

  function changeStage(taskId: string, wantedStage: (task: Task) => TaskStage): void {
    const task = allTasks.find((candidate) => candidate.id === taskId);
    if (task !== undefined) void stageChange.changeStage(task, wantedStage(task));
  }

  return {
    state: { status, scope, stage, filter, openSheet },
    /** `null` enquanto carrega ou se não carregou. */
    view: status === "ready" ? buildView() : null,
    /** A pergunta "lançar no financeiro?" quando se conclui uma tarefa com valor. */
    completion:
      stageChange.pending === null
        ? null
        : {
            pending: stageChange.pending,
            today,
            choose: stageChange.confirm,
            cancel: stageChange.cancel,
          },
    controls: {
      setScope,
      setStage,
      setFilter,
      openAddSheet: () => setOpenSheet({ kind: "add" }),
      openDetail: (taskId: string) => setOpenSheet({ kind: "detail", taskId }),
      closeSheet: () => setOpenSheet(null),
    },
    actions: {
      toggleDone: (taskId: string) =>
        changeStage(taskId, (task) => services.taskStageChangeService.toggledStage(task)),
      moveToStage: (taskId: string, wanted: TaskStage) => changeStage(taskId, () => wanted),
      pullToCycle: (taskId: string) => pullTask.mutate(taskId),
    },
  };
}
