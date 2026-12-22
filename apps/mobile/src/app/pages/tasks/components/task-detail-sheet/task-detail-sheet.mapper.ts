import { Money } from "@prumo/shared/helpers/money";
import type {
  ListedTask,
  TaskBoardResponse,
  TaskStageRequest,
} from "@prumo/shared/schemas/task.schema";
import { taskMapper } from "@/app/shared/task.mapper";

type TaskStage = TaskStageRequest["stage"];

const PRIORITY_NAMES: Record<ListedTask["priority"], string> = {
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

export type TaskDetailView = {
  title: string;
  stage: TaskStage;
  stageOptions: Array<{ value: TaskStage; label: string }>;
  /** Pares de termo e valor, só do que a tarefa tem. */
  rows: Array<[term: string, value: string]>;
  /** O botão que leva ao ciclo; `null` quando a tarefa já está num. */
  pullText: string | null;
  canMoveToBacklog: boolean;
};

function dueRowText(task: ListedTask, today: string): string {
  const dueText = taskMapper.toDueText(task, today);
  if (dueText === null) return "Sem prazo";
  return task.overdueDays === null ? dueText : `${dueText} (atrasada)`;
}

/** Tudo o que a folha de detalhes mostra. */
function toView(
  task: ListedTask,
  { today, cycle }: Pick<TaskBoardResponse, "today" | "cycle">,
): TaskDetailView {
  const { cycleLabel } = task;
  const isInBacklog = cycleLabel === null;
  const rows: TaskDetailView["rows"] = [
    ["Prazo", dueRowText(task, today)],
    ["Prioridade", PRIORITY_NAMES[task.priority]],
    ["Onde está", cycleLabel === null ? "Backlog" : `Ciclo ${cycleLabel}`],
  ];
  if (task.money !== null) {
    const directionText = task.money.direction === "income" ? "a receber" : "a pagar";
    rows.push(["Valor", `${Money.ofCents(task.money.amountInCents).format()} ${directionText}`]);
  }
  return {
    title: task.title,
    stage: task.stage,
    // Fazendo só existe dentro de um ciclo.
    stageOptions: [
      { value: "todo", label: "A fazer" },
      ...(isInBacklog ? [] : [{ value: "doing" as const, label: "Fazendo" }]),
      { value: "done", label: "Feito" },
    ],
    rows,
    pullText: isInBacklog ? `Puxar para o ciclo ${cycle.label}` : null,
    canMoveToBacklog: !isInBacklog && task.stage !== "done",
  };
}

export const taskDetailSheetMapper = { toView };
