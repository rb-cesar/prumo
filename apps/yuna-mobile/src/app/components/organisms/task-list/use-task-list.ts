import { useState } from "react";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { toggleClosed } from "@/app/shared/toggle-closed";
import { useTaskQueries } from "@/queries/task.queries";
import { useYunaStore } from "@/stores/yuna.store";

export function useTaskList() {
  const tasks = useTaskQueries();
  const [errorText, setErrorText] = useState<string | null>(null);
  const celebrate = useYunaStore((state) => state.celebrate);

  return {
    view: { errorText },
    actions: {
      async toggle({ id, isClosed }: TaskRowView) {
        const error = await toggleClosed(tasks, id, isClosed);
        setErrorText(error);
        if (!isClosed && error === null) celebrate();
      },
    },
  };
}
