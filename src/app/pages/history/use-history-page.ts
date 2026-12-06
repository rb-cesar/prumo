import { useState } from "react";
import { cyclesView } from "@/app/pages/history/components/cycles-view";
import { monthsView } from "@/app/pages/history/components/months-view";
import { timelineView } from "@/app/pages/history/components/timeline-view";
import { useServicesController } from "@/controllers/_controller.context";
import { useCycleHistoryController } from "@/controllers/cycle.controller";
import { useFinanceSnapshotController } from "@/controllers/transaction.controller";

/** BR-H05: a cronologia mostra 30 eventos por vez. */
const TIMELINE_PAGE_SIZE = 30;

export type HistoryTab = "months" | "cycles" | "timeline";

export function useHistoryPage() {
  const services = useServicesController();
  const financeQuery = useFinanceSnapshotController(services);
  const cyclesQuery = useCycleHistoryController(services);
  const [tab, setTab] = useState<HistoryTab>("months");
  const [timelineLimit, setTimelineLimit] = useState(TIMELINE_PAGE_SIZE);

  const isPending = financeQuery.isPending || cyclesQuery.isPending;
  const isError = financeQuery.isError || cyclesQuery.isError;
  const status = isPending ? "loading" : isError ? "error" : "ready";

  function buildView() {
    if (financeQuery.data === undefined || cyclesQuery.data === undefined) return null;
    const { envelopes, transactions } = financeQuery.data;
    const { tasks, closings, reviews } = cyclesQuery.data;
    const today = services.clock.today();
    return {
      months: monthsView(transactions, envelopes, today),
      cycles: cyclesView({ tasks, closings, transactions, envelopes, reviews, today }),
      timeline: timelineView(transactions, envelopes, tasks, today, timelineLimit),
    };
  }

  return {
    state: { status, tab },
    /** `null` enquanto carrega ou se não carregou. */
    view: status === "ready" ? buildView() : null,
    controls: {
      selectTab: setTab,
      /** BR-H05: "Ver mais" traz mais 30 eventos. */
      showMoreTimeline: () => setTimelineLimit((current) => current + TIMELINE_PAGE_SIZE),
    },
  };
}
