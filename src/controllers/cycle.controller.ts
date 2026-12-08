/*
 * Os hooks de ciclos: as revisões e o histórico das semanas.
 */

import { useQuery } from "@tanstack/react-query";
import { SystemClock } from "../infra/system-clock";
import type { CycleReviewRefusal } from "../schemas/cycle-review.schema";
import { CycleReviewService, type ReviewAnswers } from "../services/cycle-review.service";
import type { CycleSettlementService } from "../services/cycle-settlement.service";
import { useWriteController } from "./_controller.base";
import { taskKeys } from "./task.controller";

export const cycleKeys = { reviews: ["cycles", "reviews"] as const };

const ownReviewService = new CycleReviewService();
const clock = new SystemClock();

export function useCycleController() {
  const write = useWriteController();
  const reviewsQuery = useQuery({
    queryKey: cycleKeys.reviews,
    queryFn: () => ownReviewService.list(),
  });
  const status = reviewsQuery.isPending ? "loading" : reviewsQuery.isError ? "error" : "ready";

  return {
    status,
    /** BR-H06: o ciclo de hoje já tem revisão salva. */
    isCurrentCycleReviewed: ownReviewService.hasReviewOfCycle(
      reviewsQuery.data ?? [],
      clock.today(),
    ),
    /** BR-H06: revisa o ciclo de hoje. */
    saveReview: (answers: ReviewAnswers) =>
      write<CycleReviewRefusal>(() => ownReviewService.save(answers), cycleKeys.reviews),
  };
}

export type CycleHistoryServices = {
  cycleSettlementService: CycleSettlementService;
  cycleReviewService: CycleReviewService;
};

/**
 * As tarefas já acertadas (BR-T08), os fechamentos e as revisões. Os fechamentos (BR-H08) só se leem
 * depois, porque o próprio acerto os anota.
 */
export function useCycleHistoryController({
  cycleSettlementService,
  cycleReviewService,
}: CycleHistoryServices) {
  return useQuery({
    queryKey: taskKeys.forHistory,
    queryFn: async () => {
      const tasks = await cycleSettlementService.settleEndedCycles();
      const [closings, reviews] = await Promise.all([
        cycleSettlementService.listClosings(),
        cycleReviewService.list(),
      ]);
      return { tasks, closings, reviews };
    },
  });
}
