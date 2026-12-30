import { useState } from "react";
import type { UndoStep } from "@/app/pages/chat/chat-page.mapper";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";

export function useUndo(steps: readonly UndoStep[]) {
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [isDone, setIsDone] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  function undoStep(step: UndoStep) {
    switch (step.kind) {
      case "remove-task":
        return tasks.remove(step.id);
      case "reopen-task":
        return tasks.reopen(step.id);
      case "restore-task": {
        const { title, priority, dueDate, dueTime, milestoneId, money } = step.before;
        const before = { title, priority, dueDate, dueTime, milestoneId, money };
        return tasks.edit(step.id, before as Parameters<typeof tasks.edit>[1]);
      }
      case "remove-milestone":
        return milestones.remove(step.id);
      case "reopen-milestone":
        return milestones.reopen(step.id);
      case "restore-milestone":
        return milestones.edit(step.id, step.before);
    }
  }

  return {
    isDone,
    errorText,
    /** Do último para o primeiro: a tarefa sai antes do milestone dela. */
    async undo(): Promise<void> {
      setIsDone(true);
      for (const step of [...steps].reverse()) {
        const outcome = await undoStep(step);
        if (!outcome.ok) setErrorText(failureMapper.toText(outcome.reason));
      }
    },
  };
}
