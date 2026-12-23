import { useState } from "react";
import { useParams } from "react-router-dom";
import { failureMapper } from "@/app/shared/failure.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { useFinanceQueries } from "@/queries/finance.queries";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { taskPageMapper } from "./task-page.mapper";

export function useTaskPage() {
  const { taskId = "" } = useParams();
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const finance = useFinanceQueries();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const status = joinedStatus(tasks.status, milestones.status, finance.status);
  const task = status === "ready" ? tasks.detailOf(taskId) : null;

  return {
    state: { status, isFormOpen, errorText },
    /** `null` enquanto carrega, se não carregou ou se a tarefa não existe. */
    view:
      task === null
        ? null
        : {
            task,
            today: tasks.today,
            title: task.title,
            isClosed: task.status === "closed",
            milestoneTitle:
              milestones.milestones.find(({ id }) => id === task.milestoneId)?.title ??
              "Sem milestone",
            chips: taskPageMapper.toChips(task),
            facts: taskPageMapper.toFacts(task, finance.envelopes, tasks.today),
          },
    controls: { openForm: () => setIsFormOpen(true), closeForm: () => setIsFormOpen(false) },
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
