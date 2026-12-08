/*
 * Os hooks de finanças: pedem aos services e deixam as consultas em dia.
 */

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { handleError } from "../helpers/handle-error";
import type { Envelope } from "../schemas/envelope.schema";
import type { OpeningBalanceRefusal } from "../schemas/opening-balance.schema";
import type { Transaction, TransactionRefusal } from "../schemas/transaction.schema";
import { EnvelopeService } from "../services/envelope.service";
import { OpeningBalanceService } from "../services/opening-balance.service";
import {
  type ExpenseRequest,
  type IncomeRequest,
  TransactionService,
} from "../services/transaction.service";

export const transactionKeys = { all: ["transactions"] as const };

/** Os services de onde saem os dados de finanças. */
export type FinanceServices = {
  transactionService: TransactionService;
  envelopeService: EnvelopeService;
  openingBalanceService: OpeningBalanceService;
};

/** Tudo o que as contas de finanças leem: envelopes, lançamentos e saldo inicial. */
export type FinanceSnapshot = {
  envelopes: Envelope[];
  transactions: Transaction[];
  /** `null` enquanto a pessoa ainda não informou o saldo inicial. */
  openingBalanceInCents: number | null;
};

/** Os services deste controller (ADR 0010). Quem ainda não migrou passa os seus. */
const ownServices: FinanceServices = {
  transactionService: new TransactionService(),
  envelopeService: new EnvelopeService(),
  openingBalanceService: new OpeningBalanceService(),
};

/**
 * A consulta de finanças: as telas leem e a folha de concluir tarefa busca com a mesma chave, então
 * um lançamento novo atualiza todas.
 */
export function financeSnapshotQuery({
  transactionService,
  envelopeService,
  openingBalanceService,
}: FinanceServices = ownServices) {
  return queryOptions({
    queryKey: transactionKeys.all,
    queryFn: async (): Promise<FinanceSnapshot> => {
      const [envelopes, transactions, openingBalanceInCents] = await Promise.all([
        envelopeService.list(),
        transactionService.list(),
        openingBalanceService.get(),
      ]);
      return { envelopes, transactions, openingBalanceInCents };
    },
  });
}

export function useFinanceSnapshotController(services: FinanceServices) {
  return useQuery(financeSnapshotQuery(services));
}

/** Um pedido que grava: a recusa volta como resultado; só o que deu certo atualiza as telas. */
function useFinanceWriteController<Input, Reason extends string>(
  write: (input: Input) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => handleError<unknown, Reason>(() => write(input)),
    onSuccess: async (outcome) => {
      if (outcome.ok) await queryClient.invalidateQueries({ queryKey: transactionKeys.all });
    },
  });
}

export function useCreateExpenseController(transactionService: TransactionService) {
  return useFinanceWriteController<ExpenseRequest, TransactionRefusal>((request) =>
    transactionService.createExpense(request),
  );
}

export function useCreateIncomeController(transactionService: TransactionService) {
  return useFinanceWriteController<IncomeRequest, TransactionRefusal>((request) =>
    transactionService.createIncome(request),
  );
}

export function useRemoveTransactionController(transactionService: TransactionService) {
  return useFinanceWriteController<string, never>((transactionId) =>
    transactionService.remove(transactionId),
  );
}

export function useSaveOpeningBalanceController(openingBalanceService: OpeningBalanceService) {
  return useFinanceWriteController<number, OpeningBalanceRefusal>((amountInCents) =>
    openingBalanceService.save(amountInCents),
  );
}
