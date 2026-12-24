import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { milestoneCardMapper } from "@/app/pages/tasks/components/milestone-card";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskRowMapper } from "@/app/shared/task-row.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { type TaskFilter, useTaskQueries } from "@/queries/task.queries";

export type TasksView = "milestones" | "all";

export const FILTER_OPTIONS: ReadonlyArray<{ value: TaskFilter; label: string }> = [
  { value: "all", label: "Todas" },
  { value: "open", label: "Abertas" },
  { value: "money", label: "Com valor" },
  { value: "high", label: "Prioridade alta" },
  { value: "loose", label: "Sem milestone" },
  { value: "closed", label: "Fechadas" },
];

const EMPTY_TEXTS = {
  all: { title: "Nenhuma tarefa ainda", hint: "Crie uma no botão + do alto." },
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
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [openSheet, setOpenSheet] = useState<"task" | "milestone" | null>(null);
  // O que se vê fica no endereço: abrir uma tarefa e voltar cai na mesma lista.
  const [searchParams, setSearchParams] = useSearchParams();
  const shownView: TasksView = searchParams.get("view") === "all" ? "all" : "milestones";
  const filter =
    FILTER_OPTIONS.find((option) => option.value === searchParams.get("filter"))?.value ?? "all";

  const status = joinedStatus(tasks.status, milestones.status);
  const { today } = tasks;

  return {
    state: { status, shownView, filter, openSheet },
    /** `null` enquanto carrega ou se não carregou. */
    view:
      status !== "ready"
        ? null
        : {
            subtitle: subtitleOf(milestones.open.length),
            openMilestones: milestones.open.map((summary) =>
              milestoneCardMapper.toView(summary, today),
            ),
            closedMilestones: milestones.closed.map((summary) =>
              milestoneCardMapper.toView(summary, today),
            ),
            /** "5 tarefas soltas" */
            looseText: `${milestones.looseOpenCount} ${milestones.looseOpenCount === 1 ? "tarefa solta" : "tarefas soltas"}`,
            rows: tasks.matching(filter).map((task) => taskRowMapper.toView(task, today)),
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
