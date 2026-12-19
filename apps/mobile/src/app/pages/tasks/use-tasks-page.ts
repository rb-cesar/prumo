import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { type TaskChipView, taskChips } from "@/app/shared/task-chips";
import {
  type DatedTask,
  type TaskBoard,
  type TaskFilter,
  useTaskController,
} from "@/controllers/task.controller";
import { useTaskStageChangeController } from "@/controllers/task-stage-change.controller";
import type { MoneyDirection, Task, TaskScope, TaskStage } from "@/schemas/task.schema";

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
export function taskRowView(task: DatedTask, today: string): TaskRowView {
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

/** `board` já vem com as contas e só com as tarefas escolhidas. */
export function tasksPageView(board: TaskBoard, scope: TaskScope, stage: TaskStage): TasksPageView {
  return {
    cycleLabel: board.cycleLabel,
    counts: board.counts,
    rows: board.tasks.map((task) => taskRowView(task, board.today)),
    emptyText: EMPTY_TEXTS[scope === "backlog" ? "backlog" : stage],
  };
}

export function useTasksPage() {
  const [scope, setScope] = useState<TaskScope>("cycle");
  const [stage, setStage] = useState<TaskStage>("todo");
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
  const tasks = useTaskController({ scope, stage, filter });
  const stageChange = useTaskStageChangeController();

  function withTask(taskId: string, run: (task: Task) => Promise<void>): void {
    const detail = tasks.detailOf(taskId);
    if (detail !== null) void run(detail.task);
  }

  return {
    state: { status: tasks.status, scope, stage, filter, openSheet },
    /** `null` enquanto carrega ou se não carregou. */
    view: tasks.board === null ? null : tasksPageView(tasks.board, scope, stage),
    /** A pergunta "lançar no financeiro?" quando se conclui uma tarefa com valor. */
    completion:
      stageChange.pending === null
        ? null
        : {
            pending: stageChange.pending,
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
      toggleDone: (taskId: string) => withTask(taskId, stageChange.toggleDone),
      moveToStage: (taskId: string, wanted: TaskStage) =>
        withTask(taskId, (task) => stageChange.changeStage(task, wanted)),
      pullToCycle(taskId: string): void {
        void tasks.pullToCycle(taskId);
      },
    },
  };
}
