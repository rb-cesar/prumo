import { useState } from "react";
import { useParams } from "react-router-dom";
import { failureMapper } from "@/app/shared/failure.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { milestonePageMapper } from "./milestone-page.mapper";

export function useMilestonePage() {
  const { milestoneId = "" } = useParams();
  const milestones = useMilestoneQueries();
  const tasks = useTaskQueries();
  const [openSheet, setOpenSheet] = useState<"task" | "edit" | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const detail = milestones.detailOf(milestoneId);

  return {
    state: { status: joinedStatus(milestones.status, tasks.status), openSheet, errorText },
    /** `null` enquanto carrega, se não carregou ou se o milestone não existe. */
    view:
      detail === null
        ? null
        : milestonePageMapper.toView(detail, tasks.ofMilestone(milestoneId), milestones.today),
    controls: {
      openTaskForm: () => setOpenSheet("task"),
      openEditForm: () => setOpenSheet("edit"),
      closeSheet: () => setOpenSheet(null),
    },
    actions: {
      async toggleClosed(): Promise<void> {
        const isClosed = detail?.closedDate !== null;
        const outcome = await (isClosed
          ? milestones.reopen(milestoneId)
          : milestones.close(milestoneId));
        setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason));
      },
    },
  };
}
