import { useState } from "react";
import { useHistoryQueries } from "@/queries/history.queries";
import { historyPageMapper } from "./history-page.mapper";

/** BR-H05: a cronologia mostra 30 eventos por vez. */
const TIMELINE_PAGE_SIZE = 30;

export type HistoryTab = "months" | "cycles" | "timeline";

export function useHistoryPage() {
  const [tab, setTab] = useState<HistoryTab>("months");
  const [timelineLimit, setTimelineLimit] = useState(TIMELINE_PAGE_SIZE);
  const { status, history, reload } = useHistoryQueries(timelineLimit);

  return {
    state: { status, tab },
    /** `null` enquanto carrega ou se não carregou. */
    view: history === null ? null : historyPageMapper.toView(history),
    controls: {
      selectTab: setTab,
      /** BR-H05: "Ver mais" traz mais 30 eventos. */
      showMoreTimeline: () => setTimelineLimit((current) => current + TIMELINE_PAGE_SIZE),
      reload,
    },
  };
}
