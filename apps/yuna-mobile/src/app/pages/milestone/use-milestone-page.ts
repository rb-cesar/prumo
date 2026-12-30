import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { milestoneCardMapper } from "@/app/pages/milestones/milestone-card.mapper";
import { failureMapper } from "@/app/shared/failure.mapper";
import { openTotalMapper } from "@/app/shared/open-total.mapper";
import { joinedStatus } from "@/app/shared/screen-status";
import { taskRowMapper } from "@/app/shared/task-row.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { useTaskQueries } from "@/queries/task.queries";

export function useMilestonePage() {
  const { milestoneId = "" } = useLocalSearchParams<{ milestoneId: string }>();
  const milestones = useMilestoneQueries();
  const tasks = useTaskQueries();
  const [openSheet, setOpenSheet] = useState<"task" | "edit" | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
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
      async toggleClosed(): Promise<void> {
        const outcome = await (detail?.closedDate === null
          ? milestones.close(milestoneId)
          : milestones.reopen(milestoneId));
        setErrorText(outcome.ok ? null : failureMapper.toText(outcome.reason));
      },
    },
  };
}
