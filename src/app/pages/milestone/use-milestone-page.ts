import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMilestoneController } from "@/controllers/milestone.controller";
import { milestonePageView } from "./milestone-view";

export function useMilestonePage() {
  const { milestoneId = "" } = useParams();
  const milestones = useMilestoneController();
  const [openSheet, setOpenSheet] = useState<"task" | "edit" | null>(null);
  const detail = milestones.detailOf(milestoneId);

  return {
    state: { status: milestones.status, openSheet },
    /** `null` enquanto carrega, se não carregou ou se o milestone não existe. */
    view: detail === null ? null : milestonePageView(detail, milestones.today),
    controls: {
      openTaskForm: () => setOpenSheet("task"),
      openEditForm: () => setOpenSheet("edit"),
      closeSheet: () => setOpenSheet(null),
    },
    actions: {
      toggleClosed(): void {
        const isClosed = detail?.summary.milestone.closedDate !== null;
        void (isClosed ? milestones.reopen(milestoneId) : milestones.close(milestoneId));
      },
    },
  };
}
