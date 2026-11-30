import type { Envelope, EnvelopeStatus } from "../../../domain/finance/envelope";
import type { Ledger } from "../../../domain/finance/ledger";
import { Money } from "../../../domain/finance/money";
import type { TransactionKind } from "../../../domain/finance/transaction";
import { describeDay } from "../../../shared/day-labels";
import { TransactionRow, type TransactionRowView } from "../../../shared/finance/transaction-row";

export type ChipView = { text: string; tone: "neg" | "near" | null };

export type EnvelopeRowView = {
  id: string;
  name: string;
  isFixed: boolean;
  spentText: string;
  budgetText: string;
  /** De 0 a 1: o quanto da barra fica preenchido (estourado enche a barra). */
  fillRatio: number;
  status: EnvelopeStatus;
  statusChip: ChipView;
};

export type TransactionDayGroup = { dayText: string; rows: TransactionRowView[] };

export type MonthSummaryView = {
  incomeText: string;
  expenseText: string;
  savedText: string;
  accountBalanceText: string;
};

/** O que a tela de finanças mostra dos lançamentos. As contas são do `Ledger`. */
export class LedgerDisplay {
  private readonly ledger: Ledger;

  constructor(ledger: Ledger) {
    this.ledger = ledger;
  }

  /** BR-F05: o que entrou, saiu e foi guardado no mês, e o saldo em conta. */
  toMonthSummaryView(openingBalanceInCents: number, month: string): MonthSummaryView {
    const monthLedger = this.ledger.inMonth(month);
    const whole = (kind: TransactionKind) =>
      Money.ofCents(monthLedger.ofKind(kind).totalInCents()).formatWhole();
    return {
      incomeText: whole("income"),
      expenseText: whole("expense"),
      savedText: whole("saving"),
      accountBalanceText: Money.ofCents(
        this.ledger.accountBalanceInCents(openingBalanceInCents),
      ).format(),
    };
  }

  /** BR-F04: a linha de um envelope, com o gasto do mês, a barra e a situação. */
  toEnvelopeRowView(envelope: Envelope, month: string): EnvelopeRowView {
    const spentInCents = this.ledger.spentInEnvelope(envelope.id, month);
    const status = envelope.statusAfterSpending(spentInCents);
    const remainingInCents = envelope.remainingAfterSpending(spentInCents);
    const statusChip: ChipView =
      status === "over-budget"
        ? { text: `Estourou ${Money.ofCents(-remainingInCents).format()}`, tone: "neg" }
        : {
            text: `Restam ${Money.ofCents(remainingInCents).format()}`,
            tone: status === "near-limit" ? "near" : null,
          };
    return {
      id: envelope.id,
      name: envelope.name,
      isFixed: envelope.isFixed,
      spentText: Money.ofCents(spentInCents).formatWhole(),
      budgetText: Money.ofCents(envelope.budgetInCents).formatWhole(),
      fillRatio: Math.min(1, spentInCents / envelope.budgetInCents),
      status,
      statusChip,
    };
  }

  /** BR-F09: agrupados por dia, do mais novo para o mais antigo, com filtro opcional por envelope. */
  groupedByDay(
    envelopes: readonly Envelope[],
    today: string,
    envelopeFilterId: string | null,
  ): TransactionDayGroup[] {
    const shown = (
      envelopeFilterId === null ? this.ledger : this.ledger.ofEnvelope(envelopeFilterId)
    ).toArray();
    const newestFirst = [...shown].sort((first, second) => second.date.localeCompare(first.date));

    const groups: Array<TransactionDayGroup & { date: string }> = [];
    for (const transaction of newestFirst) {
      const row = new TransactionRow(transaction).toView(envelopes);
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
}
