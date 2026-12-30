import type { ChatChanges } from "@prumo/shared/schemas/chat.schema";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { changeMapper } from "./change.mapper";
import type { FoundView } from "./found.mapper";

/** A proposta sobre um registro. Nada é gravado sem o toque em confirmar. */
export function useChangeCard(found: FoundView, changes: ChatChanges) {
  const tasks = useTaskQueries();
  const milestones = useMilestoneQueries();
  const [wasApplied, setWasApplied] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const proposal =
    found.task === undefined
      ? changeMapper.ofMilestone(found.milestone, changes, tasks.today)
      : changeMapper.ofTask(found.task, changes, milestones.milestones, tasks.today);

  async function save() {
    const { patch, done } = proposal;
    const queries = found.task === undefined ? milestones : tasks;
    if (Object.keys(patch).length > 0) {
      const edited = await queries.edit(found.id, patch);
      if (!edited.ok) return edited;
    }
    if (done === null) return { ok: true as const };
    return done ? queries.close(found.id) : queries.reopen(found.id);
  }

  return {
    view: { ...proposal, wasApplied, errorText, isSaving },
    actions: {
      async apply() {
        setIsSaving(true);
        setErrorText(null);
        const outcome = await save();
        setIsSaving(false);
        if (outcome.ok) setWasApplied(true);
        else setErrorText(failureMapper.toText(outcome.reason));
      },
    },
  };
}
