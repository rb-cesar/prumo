import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  FinanceRuleViolation,
  type FinanceRuleViolationReason,
} from "../../../domain/finance/finance-rule-violation";
import { Ledger } from "../../../domain/finance/ledger";
import { Money } from "../../../domain/finance/money";
import { Transaction } from "../../../domain/finance/transaction";
import type { Clock } from "../../../infra/clock";
import { type TasksRepository, tasksKeys } from "../../../repositories/tasks";
import { type TransactionsRepository, transactionsKeys } from "../../../repositories/transactions";
import type { AppActions } from "../../../shared/actions/app-actions";
import type { CreateExpense } from "../../../shared/actions/finance-actions";
import { describeMonth, monthName } from "../../../shared/day-labels";
import { financeSnapshotQuery } from "../../../shared/finance/finance-snapshot";
import type { TransactionRowView } from "../../../shared/finance/transaction-row";
import type { IdGenerator } from "../../../shared/ids";
import { monthOf } from "../../../shared/iso-date";
import { useCompleteTask } from "../../../shared/tasks/use-complete-task";
import {
  type EnvelopeRowView,
  LedgerDisplay,
  type MonthSummaryView,
  type TransactionDayGroup,
} from "../views/ledger-display";
import { type PayableRowView, Payables } from "../views/payables";

export type MoneyPageDeps = {
  actions: AppActions;
  tasks: TasksRepository;
  transactions: TransactionsRepository;
  clock: Clock;
  generateId: IdGenerator;
};

export type MoneyScreenState =
  | { status: "loading" }
  | { status: "error"; reason: "data-unavailable" }
  | {
      status: "ready";
      /** "novembro de 2026" */
      monthText: string;
      /** "novembro", para "Envelopes de novembro". */
      monthName: string;
      summary: MonthSummaryView;
      /** Verdadeiro até a pessoa informar o saldo inicial (BR-F05). */
      needsOpeningBalance: boolean;
      envelopes: EnvelopeRowView[];
      /** Envelope que filtra a lista de lançamentos; `null` mostra todos. */
      envelopeFilter: { id: string; name: string } | null;
      payables: PayableRowView[];
      dayGroups: TransactionDayGroup[];
    };

/** O que a pessoa preenche ao registrar um gasto ou uma receita. */
export type NewTransactionForm = {
  kind: "expense" | "income";
  amountText: string;
  description: string;
  envelopeId: string;
};

export type SaveResult =
  | { ok: true }
  | {
      ok: false;
      reason: FinanceRuleViolationReason | CreateExpense["reason"] | "amount-not-a-number";
    };

export function useMoneyPage({
  actions: appActions,
  tasks: tasksRepository,
  transactions: transactionsRepository,
  clock,
  generateId,
}: MoneyPageDeps) {
  const queryClient = useQueryClient();
  const completeTask = useCompleteTask({
    tasks: tasksRepository,
    transactions: transactionsRepository,
    clock,
    generateId,
  });
  const [envelopeFilterId, setEnvelopeFilterId] = useState<string | null>(null);
  const today = clock.today();
  const month = monthOf(today);

  const financeQuery = useQuery(financeSnapshotQuery(transactionsRepository));
  const tasksQuery = useQuery({
    queryKey: tasksKeys.withMoney,
    queryFn: () => tasksRepository.list(),
  });

  const refreshFinance = () => queryClient.invalidateQueries({ queryKey: transactionsKeys.all });
  const saveTransaction = useMutation({
    mutationFn: (transaction: Transaction) => transactionsRepository.saveTransaction(transaction),
    onSuccess: refreshFinance,
  });
  const createExpense = useMutation({
    mutationFn: (parameters: CreateExpense["parameters"]) =>
      appActions.finance.run("createExpense", parameters),
    onSuccess: (result) => (result.ok ? refreshFinance() : undefined),
  });
  const removeTransaction = useMutation({
    mutationFn: (transactionId: string) => transactionsRepository.removeTransaction(transactionId),
    onSuccess: refreshFinance,
  });
  const saveOpeningBalance = useMutation({
    mutationFn: (amountInCents: number) =>
      transactionsRepository.saveOpeningBalanceInCents(amountInCents),
    onSuccess: refreshFinance,
  });

  const state: MoneyScreenState = (() => {
    if (financeQuery.isPending || tasksQuery.isPending) return { status: "loading" } as const;
    if (financeQuery.isError || tasksQuery.isError) {
      return { status: "error", reason: "data-unavailable" } as const;
    }

    const { envelopes, transactions, openingBalanceInCents } = financeQuery.data;
    const ledger = new Ledger(transactions);
    const ledgerDisplay = new LedgerDisplay(ledger);
    const filterEnvelope = envelopes.find((envelope) => envelope.id === envelopeFilterId);
    return {
      status: "ready",
      monthText: describeMonth(today),
      monthName: monthName(today),
      summary: ledgerDisplay.toMonthSummaryView(openingBalanceInCents ?? 0, month),
      needsOpeningBalance: openingBalanceInCents === null,
      envelopes: envelopes.map((envelope) => ledgerDisplay.toEnvelopeRowView(envelope, month)),
      envelopeFilter:
        filterEnvelope === undefined ? null : { id: filterEnvelope.id, name: filterEnvelope.name },
      payables: new Payables(tasksQuery.data).toRowViews(today),
      dayGroups: ledgerDisplay.groupedByDay(envelopes, today, envelopeFilterId),
    } as const;
  })();

  const envelopeOptions = (financeQuery.data?.envelopes ?? []).map((envelope) => ({
    id: envelope.id,
    name: envelope.name,
  }));

  function findTransactionRow(transactionId: string): TransactionRowView | undefined {
    if (state.status !== "ready") return undefined;
    return state.dayGroups.flatMap((group) => group.rows).find((row) => row.id === transactionId);
  }

  return {
    state,
    today,
    envelopeOptions,
    findTransactionRow,
    /** A pergunta "lançar no financeiro?" quando se conclui uma pendência com valor. */
    completion: {
      pending: completeTask.pending,
      choose: completeTask.confirm,
      cancel: completeTask.cancel,
    },
    controls: {
      /** Tocar no envelope filtra a lista; tocar de novo limpa o filtro (BR-F09). */
      toggleEnvelopeFilter: (envelopeId: string) =>
        setEnvelopeFilterId((current) => (current === envelopeId ? null : envelopeId)),
    },
    actions: {
      /** BR-F03: a data é sempre a de hoje. */
      async addTransaction(form: NewTransactionForm): Promise<SaveResult> {
        const amountInCents = Money.parse(form.amountText)?.cents ?? null;
        if (amountInCents === null) return { ok: false, reason: "amount-not-a-number" };
        if (form.kind === "expense") {
          const result = await createExpense.mutateAsync({
            id: generateId(),
            amountInCents,
            description: form.description,
            envelopeId: form.envelopeId === "" ? null : form.envelopeId,
          });
          return result.ok ? { ok: true } : { ok: false, reason: result.reason };
        }
        // A receita ainda é criada aqui; ganha a action dela depois (ADR 0004).
        try {
          const transaction = Transaction.create({
            id: generateId(),
            kind: form.kind,
            amountInCents,
            date: today,
            description: form.description,
            envelopeId: null,
          });
          await saveTransaction.mutateAsync(transaction);
          return { ok: true };
        } catch (error) {
          if (error instanceof FinanceRuleViolation) return { ok: false, reason: error.reason };
          throw error;
        }
      },
      removeTransaction: (transactionId: string) => removeTransaction.mutate(transactionId),
      /** BR-F10: tocar no círculo de uma pendência a pagar ou a receber pergunta se lança. */
      completePayable(taskId: string): void {
        const task = tasksQuery.data?.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void completeTask.changeStage(task, "done");
      },
      /** BR-F05: o saldo inicial pode ser zero, nunca negativo. */
      async saveOpeningBalance(amountText: string): Promise<SaveResult> {
        const amountInCents = Money.parse(amountText)?.cents ?? null;
        if (amountInCents === null) return { ok: false, reason: "amount-not-a-number" };
        await saveOpeningBalance.mutateAsync(amountInCents);
        return { ok: true };
      },
    },
  };
}
