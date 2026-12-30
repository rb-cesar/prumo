import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskRowMapper } from "@/app/shared/task-row.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";

export function useTaskPage() {
  const { taskId = "" } = useLocalSearchParams<{ taskId: string }>();
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const status = joinedStatus(tasks.status, milestones.status);
  const task = status === "ready" ? tasks.detailOf(taskId) : null;

  return {
    state: { status, isFormOpen, errorText },
    /** `null` enquanto carrega, se não carregou ou se a tarefa não existe. */
    view:
      task === null
        ? null
        : {
            task,
            row: taskRowMapper.toView(task, tasks.today),
            milestoneTitle:
              milestones.milestones.find(({ id }) => id === task.milestoneId)?.title ??
              "Sem milestone",
          },
    controls: {
      openForm: () => setIsFormOpen(true),
      closeForm: () => setIsFormOpen(false),
      reload: tasks.reload,
      goBack: () => (router.canGoBack() ? router.back() : router.replace("/tasks")),
    },
    actions: {
      async toggleClosed(): Promise<void> {
        const outcome = await (task?.status === "closed"
          ? tasks.reopen(taskId)
          : tasks.close(taskId));
        setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason));
      },
    },
  };
}
