import { useState } from "react";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { toggleClosed } from "@/app/shared/toggle-closed";
import { useTaskQueries } from "@/queries/task.queries";

export function useTaskList() {
  const tasks = useTaskQueries();
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: { errorText },
    actions: {
      async toggle({ id, isClosed }: TaskRowView) {
        setErrorText(await toggleClosed(tasks, id, isClosed));
      },
    },
  };
}
