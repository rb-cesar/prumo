/*
 * Os hooks de finanças: pedem aos services e deixam as consultas em dia.
 */

import { queryOptions, useQuery } from "@tanstack/react-query";
import { SystemClock } from "../infra/system-clock";
import type { Envelope } from "../schemas/envelope.schema";
import type { OpeningBalanceRefusal } from "../schemas/opening-balance.schema";
import type { Transaction, TransactionRefusal } from "../schemas/transaction.schema";
import { EnvelopeService } from "../services/envelope.service";
import { FinanceBoardService } from "../services/finance-board.service";
import { OpeningBalanceService } from "../services/opening-balance.service";
import {
  type ExpenseRequest,
  type IncomeRequest,
  TransactionService,
} from "../services/transaction.service";
import { useWriteController } from "./_controller.base";

export type { EverydayBudget, SpendingPace } from "../services/everyday-budget.service";
export type { EnvelopeSummary, FinanceBoard } from "../services/finance-board.service";
export type { EnvelopeStatus } from "../services/ledger.service";
export type { WeeklySpendingTone, WeekSpending } from "../services/weekly-plan.service";

const financeBoardService = new FinanceBoardService();
const clock = new SystemClock();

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

/** `envelopeFilterId` é o envelope que filtra a lista de lançamentos. */
export function useTransactionController(envelopeFilterId: string | null = null) {
  const write = useWriteController();
  const financeQuery = useQuery(financeSnapshotQuery());
  const status = financeQuery.isPending ? "loading" : financeQuery.isError ? "error" : "ready";
  const { transactionService, openingBalanceService } = ownServices;

  return {
    status,
    /** `null` enquanto carrega ou se não carregou. */
    board:
      status === "ready" && financeQuery.data !== undefined
        ? financeBoardService.boardOf(financeQuery.data, clock.today(), envelopeFilterId)
        : null,
    createExpense: (request: ExpenseRequest) =>
      write<TransactionRefusal>(
        () => transactionService.createExpense(request),
        transactionKeys.all,
      ),
    createIncome: (request: IncomeRequest) =>
      write<TransactionRefusal>(
        () => transactionService.createIncome(request),
        transactionKeys.all,
      ),
    remove: (transactionId: string) =>
      write<never>(() => transactionService.remove(transactionId), transactionKeys.all),
    saveOpeningBalance: (amountInCents: number) =>
      write<OpeningBalanceRefusal>(
        () => openingBalanceService.save(amountInCents),
        transactionKeys.all,
      ),
  };
}
