import type { CycleClosing } from "../schemas/cycle-closing.schema";
import type { Envelope } from "../schemas/envelope.schema";
import type { Task } from "../schemas/task.schema";
import type { Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import { type Cycle, CycleService } from "./cycle.service";
import { CycleTallyService } from "./cycle-tally.service";
import { WeeklyPlanService } from "./weekly-plan.service";

/** BR-H04: sem pelo menos 3 ciclos fechados, não há o que concluir deles. */
const MIN_CLOSED_CYCLES_FOR_SUMMARY = 3;

export type CycleResultsInput = {
  tasks: readonly Task[];
  /** O fechamento anotado de cada ciclo (BR-H08). */
  closings: readonly CycleClosing[];
  transactions: readonly Transaction[];
  envelopes: readonly Envelope[];
  today: string;
};

export type CycleResult = {
  cycle: Cycle;
  isCurrent: boolean;
  plannedCount: number;
  doneCount: number;
  /** O gasto do dia a dia no ciclo. */
  spentInCents: number;
};

export type ClosedCyclesSummary = {
  closedCount: number;
  /** De tudo o que foi planejado, quanto foi concluído. */
  doneRatio: number;
  /** O maior número de tarefas concluídas num ciclo. */
  bestThroughput: number;
  /** Quando fechar tudo veio com gasto menor, em média; senão, `null`. */
  lowerSpendingWhenAllDone: { allDoneCount: number; differenceInCents: number } | null;
};

function averageOf(numbers: readonly number[]): number {
  return numbers.reduce((total, value) => total + value, 0) / numbers.length;
}

/** Os ciclos derivados das tarefas, do fechamento anotado e dos lançamentos (BR-H03, BR-H04 e BR-H06). */
export class CycleResultsService extends ServiceBase {
  private readonly cycleService: CycleService;
  private readonly cycleTallyService: CycleTallyService;
  private readonly weeklyPlanService: WeeklyPlanService;

  constructor(
    cycleService = new CycleService(),
    cycleTallyService = new CycleTallyService(),
    weeklyPlanService = new WeeklyPlanService(),
  ) {
    super();
    this.cycleService = cycleService;
    this.cycleTallyService = cycleTallyService;
    this.weeklyPlanService = weeklyPlanService;
  }

  /** O ciclo de hoje primeiro, depois os fechados do mais novo para o mais antigo. */
  of(input: CycleResultsInput): CycleResult[] {
    const currentCycle = this.cycleService.containing(input.today);
    const closed = input.closings
      .filter(
        (closing) =>
          closing.plannedCount !== null &&
          closing.plannedCount > 0 &&
          closing.cycleStart < currentCycle.start,
      )
      .sort((first, second) => second.cycleStart.localeCompare(first.cycleStart))
      .map((closing) =>
        this.resultOf(
          input,
          this.cycleService.startingOn(closing.cycleStart),
          false,
          closing.plannedCount ?? 0,
        ),
      );
    const currentPlanned = this.cycleTallyService.of(input.tasks, currentCycle).plannedCount;
    return [this.resultOf(input, currentCycle, true, currentPlanned), ...closed];
  }

  /** BR-H04: só com 3 ciclos fechados. */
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

    const differenceInCents =
      averageOf(unfinished.map((result) => result.spentInCents)) -
      averageOf(completed.map((result) => result.spentInCents));
    return differenceInCents > 0 ? { allDoneCount: completed.length, differenceInCents } : null;
  }

  private resultOf(
    input: CycleResultsInput,
    cycle: Cycle,
    isCurrent: boolean,
    plannedCount: number,
  ): CycleResult {
    const plan = this.weeklyPlanService.of(input.envelopes, cycle.start);
    return {
      cycle,
      isCurrent,
      plannedCount,
      doneCount: this.cycleTallyService.of(input.tasks, cycle).doneCount,
      spentInCents: this.weeklyPlanService.spentIn(plan, input.transactions, cycle),
    };
  }
}
