import { useState } from "react";
import { cyclesView } from "@/app/pages/history/components/cycles-view";
import { monthsView } from "@/app/pages/history/components/months-view";
import { timelineView } from "@/app/pages/history/components/timeline-view";
import { useCycleHistoryController } from "@/controllers/cycle.controller";

/** BR-H05: a cronologia mostra 30 eventos por vez. */
const TIMELINE_PAGE_SIZE = 30;

export type HistoryTab = "months" | "cycles" | "timeline";

export function useHistoryPage() {
  const [tab, setTab] = useState<HistoryTab>("months");
  const [timelineLimit, setTimelineLimit] = useState(TIMELINE_PAGE_SIZE);
  const { status, history } = useCycleHistoryController(timelineLimit);

  return {
    state: { status, tab },
    /** `null` enquanto carrega ou se não carregou. */
    view:
      history === null
        ? null
        : {
            months: monthsView(history.months, history.today),
            cycles: cyclesView(history.cycles, history.today),
            timeline: timelineView(history.timeline, history.today),
          },
    controls: {
      selectTab: setTab,
      /** BR-H05: "Ver mais" traz mais 30 eventos. */
      showMoreTimeline: () => setTimelineLimit((current) => current + TIMELINE_PAGE_SIZE),
    },
  };
}
