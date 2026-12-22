import type {
  ListedTask,
  TaskBoardResponse,
  TaskPlacement,
  TaskStageRequest,
} from "@prumo/shared/schemas/task.schema";
import { type TaskChipView, type TaskMoneyView, taskMapper } from "@/app/shared/task.mapper";

export type TaskStage = TaskStageRequest["stage"];
export type TaskFilter = "all" | "money" | "high";

/** O que a pessoa escolheu ver: o ciclo (numa etapa) ou o backlog, com um filtro. */
export type TaskChoice = { scope: TaskPlacement; stage: TaskStage; filter: TaskFilter };

export type TaskRowView = {
  id: string;
  title: string;
  stage: TaskStage;
  isDone: boolean;
  chips: TaskChipView[];
  money: TaskMoneyView | null;
};

export type TasksPageView = {
  /** "8 a 14 nov" */
  cycleLabel: string;
  counts: { cycle: number; backlog: number; todo: number; doing: number; done: number };
  rows: TaskRowView[];
  /** O que dizer quando não há linhas. */
  emptyText: { title: string; hint: string };
};

const EMPTY_TEXTS: Record<TaskStage | "backlog", TasksPageView["emptyText"]> = {
  todo: {
    title: "Nada a fazer neste filtro",
    hint: "Puxe algo do backlog ou adicione uma tarefa com o botão +.",
  },
  doing: { title: "Nada em andamento", hint: "Abra uma tarefa e mude a etapa para Fazendo." },
  done: { title: "Nada concluído ainda", hint: "Toque no círculo de uma tarefa para concluir." },
  backlog: { title: "Backlog vazio", hint: "Nenhuma tarefa com esse filtro." },
};

const MATCHES: Record<TaskFilter, (task: ListedTask) => boolean> = {
  all: () => true,
  money: (task) => task.money !== null,
  high: (task) => task.priority === "high",
};

function toRowView(task: ListedTask, today: string): TaskRowView {
  const isDone = task.stage === "done";
  return {
    id: task.id,
    title: task.title,
    stage: task.stage,
    isDone,
    // Prazo e prioridade só aparecem enquanto a tarefa está aberta.
    chips: isDone ? [] : taskMapper.toChips(task, today),
    money: taskMapper.toMoneyView(task),
  };
}

/** A lista vem da API já em ordem (BR-T05); aqui só se escolhe o que mostrar. */
function toView(board: TaskBoardResponse, { scope, stage, filter }: TaskChoice): TasksPageView {
  const inCycle = board.tasks.filter((task) => task.cycleStart === board.cycle.start);
  const inBacklog = board.tasks.filter((task) => task.cycleStart === null);
  const countOf = (wanted: TaskStage) => inCycle.filter((task) => task.stage === wanted).length;
  const listed = scope === "cycle" ? inCycle.filter((task) => task.stage === stage) : inBacklog;
  return {
    cycleLabel: board.cycle.label,
    counts: {
      cycle: inCycle.length,
      backlog: inBacklog.length,
      todo: countOf("todo"),
      doing: countOf("doing"),
      done: countOf("done"),
    },
    rows: listed.filter(MATCHES[filter]).map((task) => toRowView(task, board.today)),
    emptyText: EMPTY_TEXTS[scope === "backlog" ? "backlog" : stage],
  };
}

export const tasksPageMapper = { toView };
