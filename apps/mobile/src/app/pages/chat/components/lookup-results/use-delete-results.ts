import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import type { FoundView } from "./found.mapper";

/** Nada vem marcado: excluir não tem como desfazer. */
export function useDeleteResults(items: FoundView[]) {
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const marked = items.filter((item) => markedIds.includes(item.id));

  return {
    view: { markedIds, markedCount: marked.length, removed, errorText, isRemoving },
    actions: {
      toggle: (id: string) =>
        setMarkedIds((ids) =>
          ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
        ),
      clear: () => setMarkedIds([]),
      async remove() {
        setIsRemoving(true);
        setErrorText(null);
        for (const item of marked) {
          const outcome = await (item.task === undefined ? milestones : tasks).remove(item.id);
          if (!outcome.ok) {
            setErrorText(failureMapper.toText(outcome.reason));
            break;
          }
          setRemoved((titles) => [...titles, item.title]);
        }
        setMarkedIds([]);
        setIsRemoving(false);
      },
    },
  };
}
