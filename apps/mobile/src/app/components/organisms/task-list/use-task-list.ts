import { useEffect, useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { useTaskQueries } from "@/queries/task.queries";

/** Quanto tempo o "Desfazer" fica na tela. */
const NOTICE_MILLISECONDS = 6000;

export function useTaskList() {
  const tasks = useTaskQueries();
  const [justClosed, setJustClosed] = useState<{ taskId: string; title: string } | null>(null);

  const [errorText, setErrorText] = useState<string | null>(null);

  const report = (outcome: { ok: boolean; reason?: string }) =>
    setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason ?? ""));

  useEffect(() => {
    if (justClosed === null) return;
    const timer = setTimeout(() => setJustClosed(null), NOTICE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [justClosed]);

  return {
    view: { closedTitle: justClosed?.title ?? null, errorText },
    actions: {
      /** Fechar é um toque só; quem errou desfaz no aviso. */
      async toggle({ id, title, isClosed }: TaskRowView): Promise<void> {
        const outcome = await (isClosed ? tasks.reopen(id) : tasks.close(id));
        report(outcome);
        if (outcome.ok && !isClosed) setJustClosed({ taskId: id, title });
      },
      async undo(): Promise<void> {
        if (justClosed === null) return;
        setJustClosed(null);
        report(await tasks.reopen(justClosed.taskId));
      },
    },
  };
}
