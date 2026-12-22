/*
 * O que as telas pedem à API sobre finanças. Pagar e receber é fechar a tarefa, em `task.queries`.
 */

import type { OpeningBalanceRefusal } from "@prumo/shared/schemas/finance.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";

export const financeKeys = { all: ["finances"] as const };

export function useFinanceQueries() {
  const { write, isWriting } = useWriteQueries();
  const query = useQuery({
    queryKey: financeKeys.all,
    queryFn: async () => (await apiClient.finances.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });

  return {
    status: statusOf(query),
    /** `null` enquanto carrega ou se não carregou. */
    finances: query.data ?? null,
    envelopes: query.data?.envelopes ?? [],
    isWriting,
    reload: () => void query.refetch(),
    saveOpeningBalance: (amountInCents: number) =>
      write<OpeningBalanceRefusal>(
        () => apiClient["opening-balance"].$put({ json: { amountInCents } }),
        financeKeys.all,
      ),
  };
}
