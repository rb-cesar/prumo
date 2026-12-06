import { useState } from "react";
import { taskDueText } from "@/app/shared/task-due";
import { useServicesController } from "@/controllers/_controller.context";
import {
  useMoveTaskToBacklogController,
  useRemoveTaskController,
  useSettledTasksController,
} from "@/controllers/task.controller";
import { Money } from "@/helpers/money";
import type { Task, TaskPriority, TaskStage } from "@/schemas/task.schema";
import { AgendaService } from "@/services/agenda.service";
import { CycleService } from "@/services/cycle.service";

const agendaService = new AgendaService();
const cycleService = new CycleService();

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

function dueRowText(task: Task, today: string): string {
  const dueText = taskDueText(task, today);
  if (dueText === null) return "Sem prazo";
  return agendaService.isOverdue(task, today) ? `${dueText} (atrasada)` : dueText;
}

/** Tudo o que a folha de detalhes mostra. */
export function taskDetailView(task: Task, today: string): TaskDetailView {
  const isInBacklog = task.cycleStart === null;
  const rows: TaskDetailView["rows"] = [
    ["Prazo", dueRowText(task, today)],
    ["Prioridade", PRIORITY_NAMES[task.priority]],
    [
      "Onde está",
      task.cycleStart === null
        ? "Backlog"
        : `Ciclo ${cycleService.startingOn(task.cycleStart).label}`,
    ],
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
    pullText: isInBacklog ? `Puxar para o ciclo ${cycleService.containing(today).label}` : null,
    canMoveToBacklog: !isInBacklog && task.stage !== "done",
  };
}

export function useTaskDetailSheet(taskId: string) {
  const { cycleSettlementService, taskService, clock } = useServicesController();
  const tasksQuery = useSettledTasksController(cycleSettlementService);
  const moveToBacklog = useMoveTaskToBacklogController(taskService);
  const removeTask = useRemoveTaskController(taskService);
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  const task = tasksQuery.data?.find((candidate) => candidate.id === taskId);

  return {
    /** `null` quando a tarefa não existe mais. */
    view:
      task === undefined ? null : { ...taskDetailView(task, clock.today()), isConfirmingRemoval },
    actions: {
      moveToBacklog: () => moveToBacklog.mutate(taskId),
      askRemoval: () => setIsConfirmingRemoval(true),
      remove: () => removeTask.mutate(taskId),
    },
  };
}
