import type { CycleClosing } from "../schemas/cycle-closing.schema";
import type { CycleReview } from "../schemas/cycle-review.schema";
import type { Envelope } from "../schemas/envelope.schema";
import type { Task } from "../schemas/task.schema";
import type { Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import { CycleService } from "./cycle.service";
import {
  type ClosedCyclesSummary,
  type CycleResult,
  CycleResultsService,
} from "./cycle-results.service";
import { type HistoryEvent, HistoryEventsService } from "./history-events.service";
import {
  type MonthResult,
  MonthResultsService,
  type OverrunEnvelope,
  type SavingSummary,
} from "./month-results.service";
import { WeeklyPlanService, type WeeklySpendingTone } from "./weekly-plan.service";

export type HistoryMonths = {
  /** Do mais antigo ao atual. */
  results: MonthResult[];
  saving: SavingSummary | null;
  overrun: OverrunEnvelope | null;
};

/** Um ciclo e o gasto dele contra o plano da semana. */
export type CycleSpending = CycleResult & {
  /** De 0 a 1, para a barra. */
  spentRatio: number;
  spentTone: WeeklySpendingTone;
};

export type HistoryCycles = {
  /** O ciclo de hoje primeiro, depois os fechados do mais novo para o mais antigo. */
  results: CycleSpending[];
  summary: ClosedCyclesSummary | null;
  /** Da mais nova para a mais antiga, cada uma com o ciclo dela ("22 a 28 nov"). */
  reviews: Array<{ review: CycleReview; cycleLabel: string }>;
  weeklyPlanInCents: number;
};

export type HistoryTimeline = {
  /** Os mais recentes, até o limite pedido. */
  events: HistoryEvent[];
  hasMore: boolean;
  /** Para dar nome ao envelope de cada lançamento. */
  envelopes: readonly Envelope[];
};

/** O histórico pronto para a tela. */
export type HistoryBoard = {
  today: string;
  months: HistoryMonths;
  cycles: HistoryCycles;
  timeline: HistoryTimeline;
};

export type HistoryRecords = {
  tasks: readonly Task[];
  closings: readonly CycleClosing[];
  reviews: readonly CycleReview[];
  transactions: readonly Transaction[];
  envelopes: readonly Envelope[];
};

/** Junta o que as três visões do histórico mostram (doc/business-rules/history.md). */
export class HistoryBoardService extends ServiceBase {
  private readonly monthResultsService: MonthResultsService;
  private readonly cycleResultsService: CycleResultsService;
  private readonly historyEventsService: HistoryEventsService;
  private readonly weeklyPlanService: WeeklyPlanService;
  private readonly cycleService: CycleService;

  constructor(
    monthResultsService = new MonthResultsService(),
    cycleResultsService = new CycleResultsService(),
    historyEventsService = new HistoryEventsService(),
    weeklyPlanService = new WeeklyPlanService(),
    cycleService = new CycleService(),
  ) {
    super();
    this.monthResultsService = monthResultsService;
    this.cycleResultsService = cycleResultsService;
    this.historyEventsService = historyEventsService;
    this.weeklyPlanService = weeklyPlanService;
    this.cycleService = cycleService;
  }

  of(records: HistoryRecords, today: string, timelineLimit: number): HistoryBoard {
    return {
      today,
      months: this.monthsOf(records, today),
      cycles: this.cyclesOf(records, today),
      timeline: this.timelineOf(records, timelineLimit),
    };
  }

  monthsOf(
    { transactions, envelopes }: Pick<HistoryRecords, "transactions" | "envelopes">,
    today: string,
  ): HistoryMonths {
    const results = this.monthResultsService.recent(transactions, today);
    return {
      results,
      saving: this.monthResultsService.savingSummary(results),
      overrun: this.monthResultsService.envelopeThatMostOverran(results, transactions, envelopes),
    };
  }

  cyclesOf(records: HistoryRecords, today: string): HistoryCycles {
    const results = this.cycleResultsService.of({ ...records, today });
    return {
      results: results.map((result) => this.spendingOf(result, records.envelopes)),
      summary: this.cycleResultsService.closedSummary(results),
      reviews: [...records.reviews]
        .sort((first, second) => second.cycleStart.localeCompare(first.cycleStart))
        .map((review) => ({
          review,
          cycleLabel: this.cycleService.startingOn(review.cycleStart).label,
        })),
      weeklyPlanInCents: this.weeklyPlanService.of(records.envelopes, today).perWeekInCents,
    };
  }

  timelineOf(
    {
      transactions,
      tasks,
      envelopes,
    }: Pick<HistoryRecords, "transactions" | "tasks" | "envelopes">,
    limit: number,
  ): HistoryTimeline {
    const events = this.historyEventsService.of(transactions, tasks);
    return { events: events.slice(0, limit), hasMore: events.length > limit, envelopes };
  }

  private spendingOf(result: CycleResult, envelopes: readonly Envelope[]): CycleSpending {
    const plan = this.weeklyPlanService.of(envelopes, result.cycle.start);
    return {
      ...result,
      spentRatio: this.weeklyPlanService.fillRatioFor(plan, result.spentInCents),
      spentTone: this.weeklyPlanService.toneFor(plan, result.spentInCents),
    };
  }
}
