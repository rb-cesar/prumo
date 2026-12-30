import { router } from "expo-router";
import { useState } from "react";
import { useReloadQueries } from "@/queries/_queries.base";
import { useMilestoneQueries } from "@/queries/milestone.queries";
import { milestoneCardMapper } from "./milestone-card.mapper";

export function useMilestonesPage() {
  const milestones = useMilestoneQueries();
  const reload = useReloadQueries();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const cardOf = (summary: (typeof milestones.milestones)[number]) =>
    milestoneCardMapper.toView(summary, milestones.today);

  return {
    state: { status: milestones.status, isFormOpen },
    view: {
      open: milestones.open.map(cardOf),
      closed: milestones.closed.map(cardOf),
    },
    controls: {
      openForm: () => setIsFormOpen(true),
      closeForm: () => setIsFormOpen(false),
      reload,
      goBack: () => (router.canGoBack() ? router.back() : router.replace("/tasks")),
    },
  };
}
