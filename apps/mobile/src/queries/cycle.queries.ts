/*
 * O que as telas pedem à API sobre ciclos.
 */

import type {
  CycleReviewRefusal,
  SaveCycleReviewRequest,
} from "@prumo/shared/schemas/cycle.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";
import { historyKeys } from "./history.queries";

export const cycleKeys = { review: ["cycles", "review"] as const };

export function useCycleReviewQueries() {
  const { write, isWriting } = useWriteQueries();
  const reviewQuery = useQuery({
    queryKey: cycleKeys.review,
    queryFn: async () => (await apiClient.cycles.current.review.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });

  return {
    status: statusOf(reviewQuery),
    /** A revisão do ciclo de hoje (BR-H06). */
    isReviewed: (reviewQuery.data?.review ?? null) !== null,
    isWriting,
    reload: () => void reviewQuery.refetch(),
    save: (answers: SaveCycleReviewRequest) =>
      write<CycleReviewRefusal>(
        () => apiClient.cycles.current.review.$put({ json: answers }),
        cycleKeys.review,
        historyKeys.all,
      ),
  };
}
