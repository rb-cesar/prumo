/*
 * O que as telas pedem à API sobre finanças.
 */

import type { OpeningBalanceRefusal } from "@prumo/shared/schemas/finance.schema";
import {
  type CreateTransactionRequest,
  createTransactionRequestSchema,
  type TransactionRefusal,
} from "@prumo/shared/schemas/transaction.schema";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../infra/api-client";
import { parseWith } from "../schemas/_schema.base";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";
import { historyKeys } from "./history.queries";

export const financeKeys = { all: ["finances"] as const };

export function useFinanceQueries() {
  const { write, isWriting } = useWriteQueries();
  const financesQuery = useQuery({
    queryKey: financeKeys.all,
    queryFn: async () => (await apiClient.finances.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
  const changed = [financeKeys.all, historyKeys.all];

  return {
    status: statusOf(financesQuery),
    /** `null` enquanto carrega ou se não carregou. */
    finances: financesQuery.data ?? null,
    isWriting,
    reload: () => void financesQuery.refetch(),
    create: (transaction: CreateTransactionRequest) =>
      write<TransactionRefusal>(
        () =>
          apiClient.transactions.$post({
            json: parseWith(createTransactionRequestSchema, transaction),
          }),
        ...changed,
      ),
    remove: (transactionId: string) =>
      write<TransactionRefusal>(
        () => apiClient.transactions[":transactionId"].$delete({ param: { transactionId } }),
        ...changed,
      ),
    saveOpeningBalance: (amountInCents: number) =>
      write<OpeningBalanceRefusal>(
        () => apiClient["opening-balance"].$put({ json: { amountInCents } }),
        ...changed,
      ),
  };
}
