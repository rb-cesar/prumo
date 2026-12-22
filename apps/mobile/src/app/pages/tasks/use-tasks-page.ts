import type { ListedTask, TaskPlacement } from "@prumo/shared/schemas/task.schema";
import { useState } from "react";
import { useTaskActions } from "@/app/components/organisms/complete-task-sheet";
import { taskDetailSheetMapper } from "@/app/pages/tasks/components/task-detail-sheet";
import { useTaskQueries } from "@/queries/task.queries";
import { type TaskFilter, type TaskStage, tasksPageMapper } from "./tasks-page.mapper";

/** A folha aberta por cima da lista. */
export type OpenSheet = { kind: "add" } | { kind: "detail"; taskId: string } | null;

export function useTasksPage() {
  const [scope, setScope] = useState<TaskPlacement>("cycle");
  const [stage, setStage] = useState<TaskStage>("todo");
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
  const { status, board, reload } = useTaskQueries();
  const taskActions = useTaskActions();

  function withTask(taskId: string, run: (task: ListedTask) => Promise<void>): void {
    const task = board?.tasks.find((candidate) => candidate.id === taskId);
    if (task !== undefined) void run(task);
  }

  const detailTask =
    openSheet?.kind === "detail"
      ? board?.tasks.find((task) => task.id === openSheet.taskId)
      : undefined;

  return {
    state: { status, scope, stage, filter, openSheet, failureText: taskActions.failureText },
    /** `null` enquanto carrega ou se não carregou. */
    view:
      board === null
        ? null
        : {
            ...tasksPageMapper.toView(board, { scope, stage, filter }),
            /** A tarefa da folha de detalhes aberta; `null` se não há. */
            detail:
              detailTask === undefined ? null : taskDetailSheetMapper.toView(detailTask, board),
          },
    question: taskActions.question,
    controls: {
      setScope,
      setStage,
      setFilter,
      openAddSheet: () => setOpenSheet({ kind: "add" }),
      openDetail: (taskId: string) => setOpenSheet({ kind: "detail", taskId }),
      closeSheet: () => setOpenSheet(null),
      reload,
    },
    actions: {
      toggleDone: (taskId: string) => withTask(taskId, taskActions.toggleDone),
      moveToStage: (taskId: string, wanted: TaskStage) =>
        withTask(taskId, (task) => taskActions.changeStage(task, wanted)),
      pullToCycle(taskId: string): void {
        void taskActions.place(taskId, "cycle");
      },
      moveToBacklog(taskId: string): void {
        void taskActions.place(taskId, "backlog");
      },
      remove(taskId: string): void {
        void taskActions.remove(taskId);
      },
    },
  };
}
