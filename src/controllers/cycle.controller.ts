/*
 * Os hooks de ciclos: as revisões e o histórico das semanas.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import type { CycleReviewRefusal } from "../schemas/cycle-review.schema";
import type { CycleReviewService, ReviewAnswers } from "../services/cycle-review.service";
import type { CycleSettlementService } from "../services/cycle-settlement.service";
import { taskKeys } from "./task.controller";

export const cycleKeys = { reviews: ["cycles", "reviews"] as const };

export function useCycleReviewListController(cycleReviewService: CycleReviewService) {
  return useQuery({ queryKey: cycleKeys.reviews, queryFn: () => cycleReviewService.list() });
}

export function useSaveCycleReviewController(cycleReviewService: CycleReviewService) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answers: ReviewAnswers) =>
      handleError<unknown, CycleReviewRefusal>(() => cycleReviewService.save(answers)),
    onSuccess: async (outcome) => {
      if (outcome.ok) await queryClient.invalidateQueries({ queryKey: cycleKeys.reviews });
    },
  });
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
