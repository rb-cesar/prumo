import type { Envelope } from "../../../domain/finance/envelope";
import { Money } from "../../../domain/finance/money";
import type { Transaction } from "../../../domain/finance/transaction";
import { type MonthResult, MonthResults } from "../../../domain/history/month-results";
import { describeMonth, shortMonthName } from "../../../shared/day-labels";
import { monthOf, parseIsoDate } from "../../../shared/iso-date";
import type { InsightView } from "./insight";

/** Uma linha da visão Meses: o que entrou, saiu e foi guardado. */
export type MonthRowView = MonthResult & {
  /** "nov". */
  label: string;
  incomeText: string;
  expenseText: string;
  savedText: string;
  /** "63%", ou "—" se o mês não teve entrada. */
  rateText: string;
};

const percentText = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** A visão "Meses" da tela de histórico: linhas, nota do mês parcial e frases. Imutável. */
export class MonthlyHistory {
  private readonly results: MonthResults;
  private readonly today: string;

  constructor(transactions: readonly Transaction[], envelopes: readonly Envelope[], today: string) {
    this.results = new MonthResults(transactions, envelopes, today);
    this.today = today;
  }

  /** Os últimos 6 meses a partir do primeiro com lançamento, do mais antigo ao atual. */
  toRowViews(): MonthRowView[] {
    return this.results.recent().map((result) => this.rowViewOf(result));
  }

  /** "* Novembro até o dia 25", ou `null` se o mês atual não aparece. */
  partialMonthNote(): string | null {
    const currentMonth = monthOf(this.today);
    if (!this.results.recent().some((result) => result.month === currentMonth)) return null;
    const name = describeMonth(this.today).split(" de ")[0] ?? "";
    return `* ${name} até o dia ${parseIsoDate(this.today).getUTCDate()}.`;
  }

  insights(): InsightView[] {
    const saving = this.results.savingSummary();
    if (saving === null) return [];

    const insights: InsightView[] = [
      {
        tone: "steel",
        title: `Você guarda ${percentText(saving.averageRatio)} da renda`,
        text: `Média dos últimos ${saving.closedCount} meses fechados. O pior foi ${this.monthLabel(saving.worstMonth)}, com ${percentText(saving.lowestRatio)}.`,
      },
    ];

    const overrun = this.results.envelopeThatMostOverran();
    if (overrun !== null) {
      const { envelope, monthsOver } = overrun;
      insights.push({
        tone: "near",
        title: `${envelope.name} passou do limite em ${monthsOver} de ${this.results.recent().length} meses`,
        text: `O limite é ${Money.ofCents(envelope.budgetInCents).formatWhole()}. Vale subir o limite ou rever esses gastos, em vez de estourar de novo.`,
      });
    }
    return insights;
  }

  private rowViewOf(result: MonthResult): MonthRowView {
    const whole = (cents: number) => Money.ofCents(cents).formatWhole();
    return {
      ...result,
      label: this.monthLabel(result.month),
      incomeText: whole(result.incomeInCents),
      expenseText: whole(result.expenseInCents),
      savedText: whole(result.savedInCents),
      rateText:
        result.incomeInCents > 0 ? percentText(result.savedInCents / result.incomeInCents) : "—",
    };
  }

  /** "nov". */
  private monthLabel(month: string): string {
    return shortMonthName(`${month}-01`);
  }
}
