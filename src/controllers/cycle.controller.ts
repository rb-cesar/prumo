/*
 * Os hooks de ciclos: as revisões e o histórico das semanas.
 */

import { useQuery } from "@tanstack/react-query";
import { SystemClock } from "../infra/system-clock";
import type { CycleReviewRefusal } from "../schemas/cycle-review.schema";
import { CycleReviewService, type ReviewAnswers } from "../services/cycle-review.service";
import { CycleSettlementService } from "../services/cycle-settlement.service";
import { HistoryBoardService } from "../services/history-board.service";
import { useWriteController } from "./_controller.base";
import { taskKeys } from "./task.controller";
import { financeSnapshotQuery } from "./transaction.controller";

export type {
  HistoryBoard,
  HistoryCycles,
  HistoryMonths,
  HistoryTimeline,
} from "../services/history-board.service";
export type { HistoryEvent } from "../services/history-events.service";
export type { MonthResult } from "../services/month-results.service";
export type { WeeklySpendingTone } from "../services/weekly-plan.service";

export const cycleKeys = { reviews: ["cycles", "reviews"] as const };

const reviewService = new CycleReviewService();
const cycleSettlementService = new CycleSettlementService();
const historyBoardService = new HistoryBoardService();
const clock = new SystemClock();

export function useCycleController() {
  const write = useWriteController();
  const reviewsQuery = useQuery({
    queryKey: cycleKeys.reviews,
    queryFn: () => reviewService.list(),
  });
  const status = reviewsQuery.isPending ? "loading" : reviewsQuery.isError ? "error" : "ready";

  return {
    status,
    /** BR-H06: o ciclo de hoje já tem revisão salva. */
    isCurrentCycleReviewed: reviewService.hasReviewOfCycle(reviewsQuery.data ?? [], clock.today()),
    /** BR-H06: revisa o ciclo de hoje. */
    saveReview: (answers: ReviewAnswers) =>
      write<CycleReviewRefusal>(() => reviewService.save(answers), cycleKeys.reviews),
  };
}

/**
 * As tarefas já acertadas (BR-T08), os fechamentos e as revisões. Os fechamentos (BR-H08) só se leem
 * depois, porque o próprio acerto os anota.
 */
async function readCycleRecords() {
  const tasks = await cycleSettlementService.settleEndedCycles();
  const [closings, reviews] = await Promise.all([
    cycleSettlementService.listClosings(),
    reviewService.list(),
  ]);
  return { tasks, closings, reviews };
}

/** O histórico; `timelineLimit` é quantos eventos a cronologia mostra. */
export function useCycleHistoryController(timelineLimit: number) {
  const financeQuery = useQuery(financeSnapshotQuery());
  const recordsQuery = useQuery({ queryKey: taskKeys.forHistory, queryFn: readCycleRecords });

  const isPending = financeQuery.isPending || recordsQuery.isPending;
  const isError = financeQuery.isError || recordsQuery.isError;
  const status = isPending ? "loading" : isError ? "error" : "ready";

  return {
    status,
    /** `null` enquanto carrega ou se não carregou. */
    history:
      status === "ready" && financeQuery.data !== undefined && recordsQuery.data !== undefined
        ? historyBoardService.of(
            { ...recordsQuery.data, ...financeQuery.data },
            clock.today(),
            timelineLimit,
          )
        : null,
  };
}
