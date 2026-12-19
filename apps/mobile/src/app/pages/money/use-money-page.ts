import { describeDay, describeMonth, monthName } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { envelopeRowView } from "@/app/pages/money/components/envelope-row";
import { payableRowViews } from "@/app/pages/money/components/payable-row";
import { type TransactionRowView, transactionRowView } from "@/app/shared/transaction-row";
import { useTaskController } from "@/controllers/task.controller";
import { useTaskStageChangeController } from "@/controllers/task-stage-change.controller";
import { type FinanceBoard, useTransactionController } from "@/controllers/transaction.controller";
import type { Envelope } from "@/schemas/envelope.schema";
import type { Transaction } from "@/schemas/transaction.schema";

export type TransactionDayGroup = { dayText: string; rows: TransactionRowView[] };

type OpenSheet =
  | { kind: "add" }
  | { kind: "detail"; transactionId: string }
  | { kind: "opening-balance" }
  | null;

/** BR-F05: o que entrou, saiu e foi guardado no mês, e o saldo em conta. */
export function monthSummaryView(
  board: Pick<
    FinanceBoard,
    "incomeInCents" | "expenseInCents" | "savedInCents" | "accountBalanceInCents"
  >,
) {
  const whole = (cents: number) => Money.ofCents(cents).formatWhole();
  return {
    incomeText: whole(board.incomeInCents),
    expenseText: whole(board.expenseInCents),
    savedText: whole(board.savedInCents),
    accountBalanceText: Money.ofCents(board.accountBalanceInCents).format(),
  };
}

/** BR-F09: agrupados por dia; `transactions` já vem do mais novo para o mais antigo. */
export function transactionDayGroups(
  transactions: readonly Transaction[],
  envelopes: readonly Envelope[],
  today: string,
): TransactionDayGroup[] {
  const groups: Array<TransactionDayGroup & { date: string }> = [];
  for (const transaction of transactions) {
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
  const [envelopeFilterId, setEnvelopeFilterId] = useState<string | null>(null);
  const [chosenSheet, setChosenSheet] = useState<OpenSheet>(null);
  const [hasDismissedBalancePrompt, setHasDismissedBalancePrompt] = useState(false);
  const money = useTransactionController(envelopeFilterId);
  const tasks = useTaskController();
  const stageChange = useTaskStageChangeController();

  const statuses = [money.status, tasks.status];
  const status = statuses.includes("loading")
    ? "loading"
    : statuses.includes("error")
      ? "error"
      : "ready";

  // BR-F05: enquanto não houver saldo inicial, a tela pede por conta própria, uma vez.
  const mustAskOpeningBalance =
    status === "ready" && money.board?.needsOpeningBalance === true && !hasDismissedBalancePrompt;
  const openSheet: OpenSheet =
    chosenSheet ?? (mustAskOpeningBalance ? { kind: "opening-balance" } : null);

  function buildView() {
    const { board } = money;
    if (board === null || tasks.payables === null) return null;
    const { today } = board;
    const envelopes = board.envelopes.map((summary) => summary.envelope);
    const dayGroups = transactionDayGroups(board.transactions, envelopes, today);
    const filterEnvelope = envelopes.find((envelope) => envelope.id === envelopeFilterId);
    return {
      /** "novembro de 2026" */
      monthText: describeMonth(today),
      /** "novembro", para "Envelopes de novembro". */
      monthName: monthName(today),
      summary: monthSummaryView(board),
      needsOpeningBalance: board.needsOpeningBalance,
      envelopes: board.envelopes.map(envelopeRowView),
      /** Envelope que filtra a lista de lançamentos; `null` mostra todos. */
      envelopeFilter:
        filterEnvelope === undefined ? null : { id: filterEnvelope.id, name: filterEnvelope.name },
      payables: payableRowViews(tasks.payables, today),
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
      removeTransaction(transactionId: string): void {
        void money.remove(transactionId);
      },
      /** BR-F10: tocar no círculo de uma tarefa a pagar ou a receber pergunta se lança. */
      completePayable(taskId: string): void {
        const task = tasks.payables?.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void stageChange.changeStage(task, "done");
      },
    },
  };
}
