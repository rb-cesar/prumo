import { useState } from "react";
import { useTaskActions } from "@/app/components/organisms/complete-task-sheet";
import { useCycleReviewQueries } from "@/queries/cycle.queries";
import { useFinanceQueries } from "@/queries/finance.queries";
import { useGoalQueries } from "@/queries/goal.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { todayPageMapper } from "./today-page.mapper";

export function useTodayPage() {
  const tasks = useTaskQueries();
  const finances = useFinanceQueries();
  const goals = useGoalQueries();
  const review = useCycleReviewQueries();
  const taskActions = useTaskActions();
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  const statuses = [tasks.status, finances.status, goals.status, review.status];
  const status = statuses.includes("loading")
    ? "loading"
    : statuses.includes("error")
      ? "error"
      : "ready";

  return {
    state: { status, isReviewOpen, failureText: taskActions.failureText },
    /** `null` enquanto carrega ou se não carregou. */
    view:
      status !== "ready" ||
      tasks.board === null ||
      finances.finances === null ||
      goals.list === null
        ? null
        : todayPageMapper.toView({
            board: tasks.board,
            finances: finances.finances,
            goalFocus: goals.list.focus,
            isReviewed: review.isReviewed,
          }),
    question: taskActions.question,
    controls: {
      openReview: () => setIsReviewOpen(true),
      closeReview: () => setIsReviewOpen(false),
      reload() {
        tasks.reload();
        finances.reload();
        goals.reload();
        review.reload();
      },
    },
    actions: {
      /** Tocar no círculo conclui; se a tarefa tem valor, a pergunta de lançar abre antes. */
      completeTask(taskId: string): void {
        const task = tasks.board?.tasks.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void taskActions.changeStage(task, "done");
      },
    },
  };
}
