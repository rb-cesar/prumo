import { describeDay, describeMonth, monthName } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { FinanceResponse } from "@prumo/shared/schemas/finance.schema";
import type { TaskBoardResponse } from "@prumo/shared/schemas/task.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import { type EnvelopeRowView, envelopeRowMapper } from "@/app/pages/money/components/envelope-row";
import { type PayableRowView, payableRowMapper } from "@/app/pages/money/components/payable-row";
import { type TransactionRowView, transactionMapper } from "@/app/shared/transaction.mapper";

export type TransactionDayGroup = { dayText: string; rows: TransactionRowView[] };

export type MonthSummaryView = {
  incomeText: string;
  expenseText: string;
  savedText: string;
  accountBalanceText: string;
};

export type MoneyPageView = {
  /** "Novembro de 2026" */
  monthText: string;
  /** "novembro", para "Envelopes de novembro". */
  monthName: string;
  summary: MonthSummaryView;
  needsOpeningBalance: boolean;
  envelopes: EnvelopeRowView[];
  /** Envelope que filtra a lista de lançamentos; `null` mostra todos. */
  envelopeFilter: { id: string; name: string } | null;
  payables: PayableRowView[];
  dayGroups: TransactionDayGroup[];
  envelopeOptions: Array<{ id: string; name: string }>;
};

/** BR-F05: o que entrou, saiu e foi guardado no mês, e o saldo em conta. */
function toSummary(finances: FinanceResponse): MonthSummaryView {
  const whole = (cents: number) => Money.ofCents(cents).formatWhole();
  return {
    incomeText: whole(finances.incomeInCents),
    expenseText: whole(finances.expenseInCents),
    savedText: whole(finances.savedInCents),
    accountBalanceText: Money.ofCents(finances.accountBalanceInCents).format(),
  };
}

/** BR-F09: agrupados por dia; `transactions` já vem do mais novo para o mais antigo. */
function toDayGroups(
  transactions: readonly Transaction[],
  envelopes: readonly Envelope[],
  today: string,
): TransactionDayGroup[] {
  const groups: Array<TransactionDayGroup & { date: string }> = [];
  for (const transaction of transactions) {
    const row = transactionMapper.toRowView(transaction, envelopes);
    const lastGroup = groups.at(-1);
    if (lastGroup?.date === transaction.date) lastGroup.rows.push(row);
    else {
      const dayText = describeDay(transaction.date, today);
      groups.push({ date: transaction.date, dayText, rows: [row] });
    }
  }
  return groups.map(({ dayText, rows }) => ({ dayText, rows }));
}

function toView(
  finances: FinanceResponse,
  board: TaskBoardResponse,
  envelopeFilterId: string | null,
): MoneyPageView {
  const { today, envelopes, transactions } = finances;
  const filter = envelopes.find((envelope) => envelope.id === envelopeFilterId);
  const shown =
    filter === undefined
      ? transactions
      : transactions.filter((transaction) => transaction.envelopeId === filter.id);
  return {
    monthText: describeMonth(today),
    monthName: monthName(today),
    summary: toSummary(finances),
    needsOpeningBalance: finances.needsOpeningBalance,
    envelopes: envelopes.map(envelopeRowMapper.toView),
    envelopeFilter: filter === undefined ? null : { id: filter.id, name: filter.name },
    // BR-F10: as abertas que têm valor.
    payables: payableRowMapper.toViews(board.tasks, today),
    dayGroups: toDayGroups(shown, envelopes, today),
    envelopeOptions: envelopes.map(({ id, name }) => ({ id, name })),
  };
}

export const moneyPageMapper = { toView };
