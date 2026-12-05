import { useState } from "react";
import { useCycleHistoryController } from "../../../../controllers/cycle.controller";
import {
  type FinanceServices,
  useFinanceSnapshotController,
} from "../../../../controllers/transaction.controller";
import type { Clock } from "../../../../infra/clock";
import type { CycleReviewService } from "../../../../services/cycle-review.service";
import type { CycleSettlementService } from "../../../../services/cycle-settlement.service";
import { CycleHistory, type CycleRowView, type ReviewView } from "../views/cycle-history";
import type { InsightView } from "../views/insight";
import { MonthlyHistory, type MonthRowView } from "../views/monthly-history";
import { Timeline, type TimelineDayGroup } from "../views/timeline";

/** BR-H05: a cronologia mostra 30 eventos por vez. */
const TIMELINE_PAGE_SIZE = 30;

export type HistoryPageDeps = FinanceServices & {
  cycleReviewService: CycleReviewService;
  cycleSettlementService: CycleSettlementService;
  clock: Clock;
};

export type HistoryView = "months" | "cycles" | "timeline";

export type HistoryScreenState =
  | { status: "loading" }
  | { status: "error"; reason: "data-unavailable" }
  | {
      status: "ready";
      view: HistoryView;
      months: { rows: MonthRowView[]; partialNote: string | null; insights: InsightView[] };
      cycles: {
        rows: CycleRowView[];
        insights: InsightView[];
        reviews: ReviewView[];
        weeklyPlanText: string;
      };
      timeline: { groups: TimelineDayGroup[]; hasMore: boolean };
    };

export function useHistoryPage({
  cycleReviewService,
  cycleSettlementService,
  transactionService,
  envelopeService,
  openingBalanceService,
  clock,
}: HistoryPageDeps) {
  const financeServices = { transactionService, envelopeService, openingBalanceService };
  const [view, setView] = useState<HistoryView>("months");
  const [timelineLimit, setTimelineLimit] = useState(TIMELINE_PAGE_SIZE);
  const today = clock.today();

  const financeQuery = useFinanceSnapshotController(financeServices);
  const cyclesQuery = useCycleHistoryController({ cycleSettlementService, cycleReviewService });

  const state: HistoryScreenState = (() => {
    if (financeQuery.isPending || cyclesQuery.isPending) return { status: "loading" } as const;
    if (financeQuery.isError || cyclesQuery.isError) {
      return { status: "error", reason: "data-unavailable" } as const;
    }

    const { envelopes, transactions } = financeQuery.data;
    const { tasks, closings, reviews } = cyclesQuery.data;
    const monthly = new MonthlyHistory(transactions, envelopes, today);
    const cycleHistory = new CycleHistory({
      tasks,
      closings,
      transactions,
      envelopes,
      reviews,
      today,
    });
    const timeline = new Timeline(transactions, envelopes, tasks, today);
    return {
      status: "ready",
      view,
      months: {
        rows: monthly.toRowViews(),
        partialNote: monthly.partialMonthNote(),
        insights: monthly.insights(),
      },
      cycles: {
        rows: cycleHistory.toRowViews(),
        insights: cycleHistory.insights(),
        reviews: cycleHistory.toReviewViews(),
        weeklyPlanText: cycleHistory.weeklyPlanText,
      },
      timeline: {
        groups: timeline.toDayGroups(timelineLimit),
        hasMore: timeline.count > timelineLimit,
      },
    } as const;
  })();

  return {
    state,
    controls: {
      selectView: setView,
      /** BR-H05: "Ver mais" traz mais 30 eventos. */
      showMoreTimeline: () => setTimelineLimit((current) => current + TIMELINE_PAGE_SIZE),
    },
  };
}
