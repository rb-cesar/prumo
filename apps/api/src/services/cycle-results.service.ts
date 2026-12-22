import type { CycleClosing } from "@prumo/shared/schemas/cycle.schema";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { ClosedCyclesSummary, CycleResult } from "@prumo/shared/schemas/history.schema";
import type { Task } from "@prumo/shared/schemas/task.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import type { Cycle, CycleService } from "./cycle.service.ts";
import type { CycleTallyService } from "./cycle-tally.service.ts";
import type { WeeklyPlanService } from "./weekly-plan.service.ts";

/** BR-H04 */
const MIN_CLOSED_CYCLES_FOR_SUMMARY = 3;

export type CycleRecords = {
  tasks: readonly Task[];
  closings: readonly CycleClosing[];
  transactions: readonly Transaction[];
  envelopes: readonly Envelope[];
};

function averageOf(numbers: readonly number[]): number {
  return numbers.reduce((total, value) => total + value, 0) / numbers.length;
}

/** BR-H03 e BR-H04 */
export class CycleResultsService {
  private readonly cycleService: CycleService;
  private readonly cycleTallyService: CycleTallyService;
  private readonly weeklyPlanService: WeeklyPlanService;

  constructor(
    cycleService: CycleService,
    cycleTallyService: CycleTallyService,
    weeklyPlanService: WeeklyPlanService,
  ) {
    this.cycleService = cycleService;
    this.cycleTallyService = cycleTallyService;
    this.weeklyPlanService = weeklyPlanService;
  }

  /** O atual primeiro, depois os fechados do mais novo ao mais antigo. */
  of(records: CycleRecords, today: string): CycleResult[] {
    const current = this.cycleService.containing(today);
    const closed = records.closings
      .filter((closing) => closing.cycleStart < current.start)
      .sort((first, second) => second.cycleStart.localeCompare(first.cycleStart))
      .map((closing) =>
        this.resultOf(
          records,
          this.cycleService.containing(closing.cycleStart),
          false,
          closing.plannedCount,
        ),
      );
    const { plannedCount } = this.cycleTallyService.of(records.tasks, current);
    return [this.resultOf(records, current, true, plannedCount), ...closed];
  }

  closedSummary(results: readonly CycleResult[]): ClosedCyclesSummary | null {
    const closed = results.filter((result) => !result.isCurrent);
    if (closed.length < MIN_CLOSED_CYCLES_FOR_SUMMARY) return null;

    const totalPlanned = closed.reduce((total, result) => total + result.plannedCount, 0);
    const totalDone = closed.reduce((total, result) => total + result.doneCount, 0);
    return {
      closedCount: closed.length,
      doneRatio: totalDone / totalPlanned,
      bestThroughput: Math.max(...closed.map((result) => result.doneCount)),
      lowerSpendingWhenAllDone: this.lowerSpendingWhenAllDone(closed),
    };
  }

  private lowerSpendingWhenAllDone(
    closed: readonly CycleResult[],
  ): ClosedCyclesSummary["lowerSpendingWhenAllDone"] {
    const completed = closed.filter((result) => result.doneCount === result.plannedCount);
    const unfinished = closed.filter((result) => result.doneCount < result.plannedCount);
    if (completed.length === 0 || unfinished.length === 0) return null;

    const difference =
      averageOf(unfinished.map((result) => result.spentInCents)) -
      averageOf(completed.map((result) => result.spentInCents));
    const differenceInCents = Math.round(difference);
    return differenceInCents > 0 ? { allDoneCount: completed.length, differenceInCents } : null;
  }

  private resultOf(
    records: CycleRecords,
    cycle: Cycle,
    isCurrent: boolean,
    plannedCount: number,
  ): CycleResult {
    const plan = this.weeklyPlanService.of(records.envelopes, cycle.start);
    const spentInCents = this.weeklyPlanService.spentIn(plan, records.transactions, cycle);
    return {
      cycle: { ...cycle, label: this.cycleService.labelOf(cycle) },
      isCurrent,
      plannedCount,
      doneCount: this.cycleTallyService.of(records.tasks, cycle).doneCount,
      spentInCents,
      spentRatio: this.weeklyPlanService.fillRatioFor(plan, spentInCents),
      spentTone: this.weeklyPlanService.toneFor(plan, spentInCents),
    };
  }
}
