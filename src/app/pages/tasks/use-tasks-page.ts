import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { milestoneCardView } from "@/app/pages/tasks/components/milestone-card";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskRowView } from "@/app/shared/task-row";
import { useMilestoneController } from "@/controllers/milestone.controller";
import { type TaskFilter, useTaskController } from "@/controllers/task.controller";

export type TasksView = "milestones" | "all";

export const FILTER_OPTIONS: ReadonlyArray<{ value: TaskFilter; label: string }> = [
  { value: "open", label: "Abertas" },
  { value: "money", label: "Com valor" },
  { value: "high", label: "Prioridade alta" },
  { value: "loose", label: "Sem milestone" },
  { value: "closed", label: "Fechadas" },
];

const EMPTY_TEXTS = {
  open: { title: "Nenhuma tarefa aberta", hint: "Crie uma no botão + do alto." },
  money: { title: "Nada a pagar ou a receber", hint: "Só entram aqui as abertas com valor." },
  high: { title: "Nada com prioridade alta", hint: "A prioridade se escolhe ao editar a tarefa." },
  loose: { title: "Nenhuma tarefa solta", hint: "Toda tarefa aberta está num milestone." },
  closed: { title: "Nada fechado ainda", hint: "Toque no círculo de uma tarefa para fechar." },
};

function subtitleOf(openCount: number): string {
  if (openCount === 0) return "nenhum milestone aberto";
  return `${openCount} ${openCount === 1 ? "milestone aberto" : "milestones abertos"}`;
}

export function useTasksPage() {
  const tasks = useTaskController();
  const milestones = useMilestoneController();
  const [openSheet, setOpenSheet] = useState<"task" | "milestone" | null>(null);
  // O que se vê fica no endereço: abrir uma tarefa e voltar cai na mesma lista.
  const [searchParams, setSearchParams] = useSearchParams();
  const shownView: TasksView = searchParams.get("view") === "all" ? "all" : "milestones";
  const filter =
    FILTER_OPTIONS.find((option) => option.value === searchParams.get("filter"))?.value ?? "open";

  const status = joinedStatus(tasks.status, milestones.status);
  const { board } = milestones;
  const { today } = tasks;

  return {
    state: { status, shownView, filter, openSheet },
    /** `null` enquanto carrega ou se não carregou. */
    view:
      status !== "ready"
        ? null
        : {
            subtitle: subtitleOf(board.open.length),
            openMilestones: board.open.map((summary) => milestoneCardView(summary, today)),
            closedMilestones: board.closed.map((summary) => milestoneCardView(summary, today)),
            /** "5 tarefas soltas" */
            looseText: `${board.looseOpenCount} ${board.looseOpenCount === 1 ? "tarefa solta" : "tarefas soltas"}`,
            rows: tasks.matching(filter).map((task) => taskRowView(task, today)),
            emptyText: EMPTY_TEXTS[filter],
          },
    controls: {
      showView: (view: TasksView) => setSearchParams({ view }, { replace: true }),
      showFilter: (wanted: TaskFilter) =>
        setSearchParams({ view: "all", filter: wanted }, { replace: true }),
      openTaskForm: () => setOpenSheet("task"),
      openMilestoneForm: () => setOpenSheet("milestone"),
      closeSheet: () => setOpenSheet(null),
    },
  };
}
