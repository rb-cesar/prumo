import { useState } from "react";
import { useParams } from "react-router-dom";
import { joinedStatus } from "@/app/shared/screen-status";
import { useFinanceController } from "@/controllers/finance.controller";
import { useMilestoneController } from "@/controllers/milestone.controller";
import { useTaskController } from "@/controllers/task.controller";
import { taskFacts, taskPageChips } from "./task-view";

export function useTaskPage() {
  const { taskId = "" } = useParams();
  const tasks = useTaskController();
  const milestones = useMilestoneController();
  const finance = useFinanceController();
  const [isFormOpen, setIsFormOpen] = useState(false);

  const status = joinedStatus(tasks.status, milestones.status, finance.status);
  const task = status === "ready" ? tasks.detailOf(taskId) : null;

  return {
    state: { status, isFormOpen },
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
            chips: taskPageChips(task),
            facts: taskFacts(task, finance.envelopes, tasks.today),
          },
    controls: { openForm: () => setIsFormOpen(true), closeForm: () => setIsFormOpen(false) },
    actions: {
      toggleClosed(): void {
        void (task?.status === "closed" ? tasks.reopen(taskId) : tasks.close(taskId));
      },
    },
  };
}
