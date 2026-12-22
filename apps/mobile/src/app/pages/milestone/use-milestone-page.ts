import { useState } from "react";
import { useParams } from "react-router-dom";
import { joinedStatus } from "@/app/shared/screen-status";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { milestonePageMapper } from "./milestone-page.mapper";

export function useMilestonePage() {
  const { milestoneId = "" } = useParams();
  const milestones = useMilestoneQueries();
  const tasks = useTaskQueries();
  const [openSheet, setOpenSheet] = useState<"task" | "edit" | null>(null);
  const detail = milestones.detailOf(milestoneId);

  return {
    state: { status: joinedStatus(milestones.status, tasks.status), openSheet },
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
      toggleClosed(): void {
        const isClosed = detail?.closedDate !== null;
        void (isClosed ? milestones.reopen(milestoneId) : milestones.close(milestoneId));
      },
    },
  };
}
