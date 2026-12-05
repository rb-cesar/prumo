import { describeDay } from "../../../../helpers/day-labels";
import { Money } from "../../../../helpers/money";
import type { Envelope } from "../../../../schemas/envelope.schema";
import type { Transaction, TransactionKind } from "../../../../schemas/transaction.schema";
import { type EnvelopeStatus, LedgerService } from "../../../../services/ledger.service";
import { TransactionRow, type TransactionRowView } from "../../../shared/transaction-row";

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

/** O que a tela de finanças mostra dos lançamentos. As contas são do `LedgerService`. */
export class LedgerDisplay {
  private readonly ledgerService = new LedgerService();
  private readonly transactions: readonly Transaction[];

  constructor(transactions: readonly Transaction[]) {
    this.transactions = transactions;
  }

  /** BR-F05: o que entrou, saiu e foi guardado no mês, e o saldo em conta. */
  toMonthSummaryView(openingBalanceInCents: number, month: string): MonthSummaryView {
    const ofTheMonth = this.ledgerService.inMonth(this.transactions, month);
    const whole = (kind: TransactionKind) =>
      Money.ofCents(
        this.ledgerService.totalInCents(this.ledgerService.ofKind(ofTheMonth, kind)),
      ).formatWhole();
    return {
      incomeText: whole("income"),
      expenseText: whole("expense"),
      savedText: whole("saving"),
      accountBalanceText: Money.ofCents(
        this.ledgerService.accountBalanceInCents(this.transactions, openingBalanceInCents),
      ).format(),
    };
  }

  /** BR-F04: a linha de um envelope, com o gasto do mês, a barra e a situação. */
  toEnvelopeRowView(envelope: Envelope, month: string): EnvelopeRowView {
    const spentInCents = this.ledgerService.spentInEnvelope(this.transactions, envelope.id, month);
    const status = this.ledgerService.envelopeStatus(envelope, spentInCents);
    const remainingInCents = this.ledgerService.remainingInEnvelope(envelope, spentInCents);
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
    const shown =
      envelopeFilterId === null
        ? this.transactions
        : this.ledgerService.ofEnvelope(this.transactions, envelopeFilterId);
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
