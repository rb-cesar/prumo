import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { milestoneCardMapper } from "@/app/pages/milestones/milestone-card.mapper";
import { openTotalMapper } from "@/app/shared/open-total.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskRowMapper } from "@/app/shared/task-row.mapper";
import { toggleClosed } from "@/app/shared/toggle-closed";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { useYunaStore } from "@/stores/yuna.store";

export function useMilestonePage() {
  const { milestoneId = "" } = useLocalSearchParams<{ milestoneId: string }>();
  const milestones = useMilestoneQueries();
  const tasks = useTaskQueries();
  const [openSheet, setOpenSheet] = useState<"task" | "edit" | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const celebrate = useYunaStore((state) => state.celebrate);
  const detail = milestones.detailOf(milestoneId);
  const ownTasks = tasks.ofMilestone(milestoneId);

  return {
    state: { status: joinedStatus(milestones.status, tasks.status), openSheet, errorText },
    /** `null` enquanto carrega, se não carregou ou se o milestone não existe. */
    view:
      detail === null
        ? null
        : {
            milestone: detail,
            card: milestoneCardMapper.toView(detail, milestones.today),
            isClosed: detail.closedDate !== null,
            rows: ownTasks.map((task) => taskRowMapper.toView(task, tasks.today)),
            toPay: openTotalMapper.toText(ownTasks, "expense"),
            toReceive: openTotalMapper.toText(ownTasks, "income"),
          },
    controls: {
      openTaskForm: () => setOpenSheet("task"),
      openEditForm: () => setOpenSheet("edit"),
      closeSheet: () => setOpenSheet(null),
      reload: tasks.reload,
      goBack: () => (router.canGoBack() ? router.back() : router.replace("/milestones")),
    },
    actions: {
      async toggleClosed() {
        const isClosed = detail?.closedDate !== null;
        const error = await toggleClosed(milestones, milestoneId, isClosed);
        setErrorText(error);
        if (!isClosed && error === null) celebrate();
      },
    },
  };
}
