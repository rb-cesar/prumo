import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { useTaskQueries } from "@/queries/task.queries";

export function useTaskList() {
  const tasks = useTaskQueries();
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: { errorText },
    actions: {
      /** Concluir é um toque só; outro toque reabre. */
      async toggle({ id, isClosed }: TaskRowView): Promise<void> {
        const outcome = await (isClosed ? tasks.reopen(id) : tasks.close(id));
        setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason));
      },
    },
  };
}
