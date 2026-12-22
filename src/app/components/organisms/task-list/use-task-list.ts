import { useEffect, useState } from "react";
import type { TaskRowView } from "@/app/shared/task-row";
import { useTaskController } from "@/controllers/task.controller";

/** Quanto tempo o "Desfazer" fica na tela. */
const NOTICE_MILLISECONDS = 6000;

export function useTaskList() {
  const tasks = useTaskController();
  const [justClosed, setJustClosed] = useState<{ taskId: string; title: string } | null>(null);

  useEffect(() => {
    if (justClosed === null) return;
    const timer = setTimeout(() => setJustClosed(null), NOTICE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [justClosed]);

  return {
    view: { closedTitle: justClosed?.title ?? null },
    actions: {
      /** Fechar é um toque só; quem errou desfaz no aviso. */
      async toggle({ id, title, isClosed }: TaskRowView): Promise<void> {
        if (isClosed) {
          await tasks.reopen(id);
          return;
        }
        const outcome = await tasks.close(id);
        if (outcome.ok) setJustClosed({ taskId: id, title });
      },
      undo(): void {
        if (justClosed === null) return;
        void tasks.reopen(justClosed.taskId);
        setJustClosed(null);
      },
    },
  };
}
