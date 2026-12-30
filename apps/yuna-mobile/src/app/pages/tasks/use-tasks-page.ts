import { router } from "expo-router";
import { useState } from "react";
import { joinedStatus } from "@/app/shared/screen-status";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { type TaskFilter, useTaskQueries } from "@/queries/task.queries";
import { tasksPageMapper } from "./tasks-page.mapper";

export const FILTER_OPTIONS: ReadonlyArray<{ value: TaskFilter; label: string }> = [
  { value: "open", label: "Abertas" },
  { value: "closed", label: "Concluídas" },
  { value: "money", label: "Com valor" },
];

export function useTasksPage() {
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [filter, setFilter] = useState<TaskFilter>("open");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [request, setRequest] = useState("");

  return {
    state: { status: joinedStatus(tasks.status, milestones.status), filter, isFormOpen },
    view: {
      request,
      toPay: tasksPageMapper.toOpenTotal(tasks.all, "expense"),
      toReceive: tasksPageMapper.toOpenTotal(tasks.all, "income"),
      groups: tasksPageMapper.toGroups(tasks.matching(filter), milestones.milestones, tasks.today),
    },
    controls: {
      showFilter: setFilter,
      openForm: () => setIsFormOpen(true),
      closeForm: () => setIsFormOpen(false),
      changeRequest: setRequest,
      reload: tasks.reload,
    },
    actions: {
      /** O pedido escrito aqui vai para a conversa. */
      ask(): void {
        const say = request.trim();
        if (say === "") return;
        setRequest("");
        router.navigate({ pathname: "/", params: { say } });
      },
    },
  };
}
