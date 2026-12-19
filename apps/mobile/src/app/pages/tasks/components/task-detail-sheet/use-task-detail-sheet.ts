import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { taskDueText } from "@/app/shared/task-due";
import { type DatedTask, type TaskDetail, useTaskController } from "@/controllers/task.controller";
import type { TaskPriority, TaskStage } from "@/schemas/task.schema";

const PRIORITY_NAMES: Record<TaskPriority, string> = {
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

function dueRowText(task: DatedTask, today: string): string {
  const dueText = taskDueText(task, today);
  if (dueText === null) return "Sem prazo";
  return task.overdueDays === null ? dueText : `${dueText} (atrasada)`;
}

/** Tudo o que a folha de detalhes mostra. */
export function taskDetailView(detail: TaskDetail, today: string): TaskDetailView {
  const { task, cycleLabel, currentCycleLabel } = detail;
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
    pullText: isInBacklog ? `Puxar para o ciclo ${currentCycleLabel}` : null,
    canMoveToBacklog: !isInBacklog && task.stage !== "done",
  };
}

export function useTaskDetailSheet(taskId: string) {
  const tasks = useTaskController();
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  const detail = tasks.detailOf(taskId);

  return {
    /** `null` quando a tarefa não existe mais. */
    view: detail === null ? null : { ...taskDetailView(detail, tasks.today), isConfirmingRemoval },
    actions: {
      moveToBacklog(): void {
        void tasks.moveToBacklog(taskId);
      },
      askRemoval: () => setIsConfirmingRemoval(true),
      remove(): void {
        void tasks.remove(taskId);
      },
    },
  };
}
