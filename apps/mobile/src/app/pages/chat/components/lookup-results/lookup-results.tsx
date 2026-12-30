import type { ChatChanges, ChatLookupMode, FoundItem } from "@prumo/shared/schemas/chat.schema";
import { Link } from "react-router-dom";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { ChangeResults } from "./change-results";
import { DeleteResults } from "./delete-results";
import { EditCard } from "./edit-card";
import { type FoundView, foundMapper } from "./found.mapper";
import { FoundCard } from "./found-card";
import { NothingFound } from "./nothing-found";

type LookupResultsProps = {
  mode: ChatLookupMode;
  found: FoundItem[];
  changes: ChatChanges | null;
};

/** O que a busca achou, mostrado como está agora. */
export function LookupResults({ mode, found, changes }: LookupResultsProps) {
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();

  if (tasks.status !== "ready" || milestones.status !== "ready") return null;

  const items = found.flatMap<FoundView>(({ type, id }) => {
    if (type === "task") {
      const task = tasks.detailOf(id);
      return task === null ? [] : [foundMapper.fromTask(task, tasks.today)];
    }
    const milestone = milestones.detailOf(id);
    return milestone === null ? [] : [foundMapper.fromMilestone(milestone, tasks.today)];
  });

  // A exclusão continua montada mesmo sem itens: é ela que diz o que foi excluído.
  if (mode === "delete") return <DeleteResults items={items} />;
  if (items.length === 0) return <NothingFound />;
  if (mode === "edit" && changes !== null) {
    return <ChangeResults items={items} changes={changes} />;
  }

  return (
    <ul className="stack">
      {items.map((item) =>
        mode === "edit" ? (
          <EditCard key={item.id} found={item} startsOpen={items.length === 1} />
        ) : (
          <FoundCard key={item.id} found={item}>
            <Link className="btn btn-secondary" to={item.path}>
              Abrir
            </Link>
          </FoundCard>
        ),
      )}
    </ul>
  );
}
