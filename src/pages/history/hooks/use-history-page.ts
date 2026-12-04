import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  type FinanceServices,
  useFinanceSnapshotController,
} from "../../../controllers/transaction.controller";
import { Cycle } from "../../../domain/tasks/cycle";
import type { Clock } from "../../../infra/clock";
import type { CyclesRepository } from "../../../repositories/cycles";
import { type TasksRepository, tasksKeys } from "../../../repositories/tasks";
import { loadSettledTasks } from "../../../shared/queries/settle-ended-cycles";
import { CycleHistory, type CycleRowView, type ReviewView } from "../views/cycle-history";
import type { InsightView } from "../views/insight";
import { MonthlyHistory, type MonthRowView } from "../views/monthly-history";
import { Timeline, type TimelineDayGroup } from "../views/timeline";

/** BR-H05: a cronologia mostra 30 eventos por vez. */
const TIMELINE_PAGE_SIZE = 30;

export type HistoryPageDeps = FinanceServices & {
  cycles: CyclesRepository;
  tasks: TasksRepository;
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
  cycles: cyclesRepository,
  tasks: tasksRepository,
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
  // As tarefas vêm já acertadas (BR-T08), e só depois se leem os fechamentos (BR-H08), que a
  // própria leitura anota.
  const cyclesQuery = useQuery({
    queryKey: tasksKeys.forHistory,
    queryFn: async () => {
      const tasks = await loadSettledTasks(
        { tasks: tasksRepository, cycles: cyclesRepository },
        Cycle.containing(clock.today()),
      );
      const [closings, reviews] = await Promise.all([
        cyclesRepository.listClosings(),
        cyclesRepository.listReviews(),
      ]);
      return { tasks, closings, reviews };
    },
  });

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
