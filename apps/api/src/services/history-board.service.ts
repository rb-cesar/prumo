import type { CycleReview } from "@prumo/shared/schemas/cycle.schema";
import type { HistoryResponse } from "@prumo/shared/schemas/history.schema";
import type { CycleService } from "./cycle.service.ts";
import type { CycleRecords, CycleResultsService } from "./cycle-results.service.ts";
import type { HistoryEventsService } from "./history-events.service.ts";
import type { MonthResultsService } from "./month-results.service.ts";
import type { WeeklyPlanService } from "./weekly-plan.service.ts";

export type HistoryRecords = CycleRecords & { reviews: readonly CycleReview[] };

export class HistoryBoardService {
  private readonly monthResultsService: MonthResultsService;
  private readonly cycleResultsService: CycleResultsService;
  private readonly historyEventsService: HistoryEventsService;
  private readonly weeklyPlanService: WeeklyPlanService;
  private readonly cycleService: CycleService;

  constructor(
    monthResultsService: MonthResultsService,
    cycleResultsService: CycleResultsService,
    historyEventsService: HistoryEventsService,
    weeklyPlanService: WeeklyPlanService,
    cycleService: CycleService,
  ) {
    this.monthResultsService = monthResultsService;
    this.cycleResultsService = cycleResultsService;
    this.historyEventsService = historyEventsService;
    this.weeklyPlanService = weeklyPlanService;
    this.cycleService = cycleService;
  }

  boardOf(records: HistoryRecords, today: string, timelineLimit: number): HistoryResponse {
    return {
      today,
      months: this.monthsOf(records, today),
      cycles: this.cyclesOf(records, today),
      timeline: this.timelineOf(records, timelineLimit),
    };
  }

  private monthsOf(
    { transactions, envelopes }: HistoryRecords,
    today: string,
  ): HistoryResponse["months"] {
    const results = this.monthResultsService.recent(transactions, today);
    return {
      results,
      saving: this.monthResultsService.savingSummary(results),
      overrun: this.monthResultsService.envelopeThatMostOverran(results, transactions, envelopes),
    };
  }

  private cyclesOf(records: HistoryRecords, today: string): HistoryResponse["cycles"] {
    const results = this.cycleResultsService.of(records, today);
    return {
      results,
      summary: this.cycleResultsService.closedSummary(results),
      reviews: [...records.reviews]
        .sort((first, second) => second.cycleStart.localeCompare(first.cycleStart))
        .map((review) => ({
          ...review,
          cycleLabel: this.cycleService.labelOf(this.cycleService.containing(review.cycleStart)),
        })),
      weeklyPlanInCents: this.weeklyPlanService.of(records.envelopes, today).perWeekInCents,
    };
  }

  private timelineOf(
    { transactions, tasks, envelopes }: HistoryRecords,
    limit: number,
  ): HistoryResponse["timeline"] {
    const events = this.historyEventsService.of(transactions, tasks);
    return {
      events: events.slice(0, limit),
      hasMore: events.length > limit,
      envelopes: [...envelopes],
    };
  }
}
