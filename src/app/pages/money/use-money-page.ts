import { useState } from "react";
import { envelopeRowView } from "@/app/pages/money/components/envelope-row";
import { payableRowViews } from "@/app/pages/money/components/payable-row";
import { type TransactionRowView, transactionRowView } from "@/app/shared/transaction-row";
import { useServicesController } from "@/controllers/_controller.context";
import { useTaskListController } from "@/controllers/task.controller";
import { useTaskStageChangeController } from "@/controllers/task-stage-change.controller";
import {
  useFinanceSnapshotController,
  useRemoveTransactionController,
} from "@/controllers/transaction.controller";
import { describeDay, describeMonth, monthName } from "@/helpers/day-labels";
import { monthOf } from "@/helpers/iso-date";
import { Money } from "@/helpers/money";
import type { Envelope } from "@/schemas/envelope.schema";
import type { Transaction, TransactionKind } from "@/schemas/transaction.schema";
import { LedgerService } from "@/services/ledger.service";

const ledgerService = new LedgerService();

export type TransactionDayGroup = { dayText: string; rows: TransactionRowView[] };

type OpenSheet =
  | { kind: "add" }
  | { kind: "detail"; transactionId: string }
  | { kind: "opening-balance" }
  | null;

/** BR-F05: o que entrou, saiu e foi guardado no mês, e o saldo em conta. */
export function monthSummaryView(
  transactions: readonly Transaction[],
  openingBalanceInCents: number,
  month: string,
) {
  const ofTheMonth = ledgerService.inMonth(transactions, month);
  const whole = (kind: TransactionKind) =>
    Money.ofCents(ledgerService.totalInCents(ledgerService.ofKind(ofTheMonth, kind))).formatWhole();
  return {
    incomeText: whole("income"),
    expenseText: whole("expense"),
    savedText: whole("saving"),
    accountBalanceText: Money.ofCents(
      ledgerService.accountBalanceInCents(transactions, openingBalanceInCents),
    ).format(),
  };
}

/** BR-F09: agrupados por dia, do mais novo para o mais antigo, com filtro opcional por envelope. */
export function transactionDayGroups(
  transactions: readonly Transaction[],
  envelopes: readonly Envelope[],
  today: string,
  envelopeFilterId: string | null,
): TransactionDayGroup[] {
  const shown =
    envelopeFilterId === null
      ? transactions
      : ledgerService.ofEnvelope(transactions, envelopeFilterId);
  const newestFirst = [...shown].sort((first, second) => second.date.localeCompare(first.date));

  const groups: Array<TransactionDayGroup & { date: string }> = [];
  for (const transaction of newestFirst) {
    const row = transactionRowView(transaction, envelopes);
    const lastGroup = groups.at(-1);
    if (lastGroup?.date === transaction.date) lastGroup.rows.push(row);
    else
      groups.push({
        date: transaction.date,
        dayText: describeDay(transaction.date, today),
        rows: [row],
      });
  }
  return groups.map(({ dayText, rows }) => ({ dayText, rows }));
}

export function useMoneyPage() {
  const services = useServicesController();
  const stageChange = useTaskStageChangeController(services);
  const financeQuery = useFinanceSnapshotController(services);
  const tasksQuery = useTaskListController(services.taskService);
  const removeTransaction = useRemoveTransactionController(services.transactionService);
  const [envelopeFilterId, setEnvelopeFilterId] = useState<string | null>(null);
  const [chosenSheet, setChosenSheet] = useState<OpenSheet>(null);
  const [hasDismissedBalancePrompt, setHasDismissedBalancePrompt] = useState(false);

  const today = services.clock.today();
  const month = monthOf(today);

  const status =
    financeQuery.isPending || tasksQuery.isPending
      ? "loading"
      : financeQuery.isError || tasksQuery.isError
        ? "error"
        : "ready";

  // BR-F05: enquanto não houver saldo inicial, a tela pede por conta própria, uma vez.
  const mustAskOpeningBalance =
    status === "ready" &&
    financeQuery.data?.openingBalanceInCents === null &&
    !hasDismissedBalancePrompt;
  const openSheet: OpenSheet =
    chosenSheet ?? (mustAskOpeningBalance ? { kind: "opening-balance" } : null);

  function buildView() {
    if (financeQuery.data === undefined || tasksQuery.data === undefined) return null;
    const { envelopes, transactions, openingBalanceInCents } = financeQuery.data;
    const dayGroups = transactionDayGroups(transactions, envelopes, today, envelopeFilterId);
    const filterEnvelope = envelopes.find((envelope) => envelope.id === envelopeFilterId);
    return {
      /** "novembro de 2026" */
      monthText: describeMonth(today),
      /** "novembro", para "Envelopes de novembro". */
      monthName: monthName(today),
      summary: monthSummaryView(transactions, openingBalanceInCents ?? 0, month),
      needsOpeningBalance: openingBalanceInCents === null,
      envelopes: envelopes.map((envelope) => envelopeRowView(envelope, transactions, month)),
      /** Envelope que filtra a lista de lançamentos; `null` mostra todos. */
      envelopeFilter:
        filterEnvelope === undefined ? null : { id: filterEnvelope.id, name: filterEnvelope.name },
      payables: payableRowViews(tasksQuery.data, today),
      dayGroups,
      envelopeOptions: envelopes.map(({ id, name }) => ({ id, name })),
      /** O lançamento da folha de detalhe aberta. */
      detailRow:
        openSheet?.kind === "detail"
          ? (dayGroups
              .flatMap((group) => group.rows)
              .find((row) => row.id === openSheet.transactionId) ?? null)
          : null,
    };
  }

  return {
    state: { status, openSheet },
    /** `null` enquanto carrega ou se não carregou. */
    view: status === "ready" ? buildView() : null,
    /** A pergunta "lançar no financeiro?" quando se conclui uma tarefa com valor. */
    completion:
      stageChange.pending === null
        ? null
        : {
            pending: stageChange.pending,
            today,
            choose: stageChange.confirm,
            cancel: stageChange.cancel,
          },
    controls: {
      /** Tocar no envelope filtra a lista; tocar de novo limpa o filtro (BR-F09). */
      toggleEnvelopeFilter: (envelopeId: string) =>
        setEnvelopeFilterId((current) => (current === envelopeId ? null : envelopeId)),
      openAddSheet: () => setChosenSheet({ kind: "add" }),
      openDetail: (transactionId: string) => setChosenSheet({ kind: "detail", transactionId }),
      openOpeningBalance: () => setChosenSheet({ kind: "opening-balance" }),
      closeSheet() {
        setChosenSheet(null);
        setHasDismissedBalancePrompt(true);
      },
    },
    actions: {
      removeTransaction: (transactionId: string) => removeTransaction.mutate(transactionId),
      /** BR-F10: tocar no círculo de uma tarefa a pagar ou a receber pergunta se lança. */
      completePayable(taskId: string): void {
        const task = tasksQuery.data?.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void stageChange.changeStage(task, "done");
      },
    },
  };
}
