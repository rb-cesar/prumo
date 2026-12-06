import type { InsightView } from "@/app/pages/history/components/insight-card";
import { describeMonth, shortMonthName } from "@/helpers/day-labels";
import { monthOf, parseIsoDate } from "@/helpers/iso-date";
import { Money } from "@/helpers/money";
import type { Envelope } from "@/schemas/envelope.schema";
import type { Transaction } from "@/schemas/transaction.schema";
import { type MonthResult, MonthResultsService } from "@/services/month-results.service";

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

const monthResultsService = new MonthResultsService();

const percentText = (ratio: number) => `${Math.round(ratio * 100)}%`;
const wholeText = (cents: number) => Money.ofCents(cents).formatWhole();
/** "nov". */
const monthLabel = (month: string) => shortMonthName(`${month}-01`);

export type MonthsData = {
  rows: MonthRowView[];
  partialNote: string | null;
  insights: InsightView[];
};

function monthRowView(result: MonthResult): MonthRowView {
  return {
    ...result,
    label: monthLabel(result.month),
    incomeText: wholeText(result.incomeInCents),
    expenseText: wholeText(result.expenseInCents),
    savedText: wholeText(result.savedInCents),
    rateText:
      result.incomeInCents > 0 ? percentText(result.savedInCents / result.incomeInCents) : "—",
  };
}

/** "* Novembro até o dia 25", ou `null` se o mês atual não aparece. */
function partialMonthNote(results: MonthResult[], today: string): string | null {
  const currentMonth = monthOf(today);
  if (!results.some((result) => result.month === currentMonth)) return null;
  const name = describeMonth(today).split(" de ")[0] ?? "";
  return `* ${name} até o dia ${parseIsoDate(today).getUTCDate()}.`;
}

function monthInsights(
  results: MonthResult[],
  transactions: readonly Transaction[],
  envelopes: readonly Envelope[],
): InsightView[] {
  const saving = monthResultsService.savingSummary(results);
  if (saving === null) return [];

  const insights: InsightView[] = [
    {
      tone: "steel",
      title: `Você guarda ${percentText(saving.averageRatio)} da renda`,
      text: `Média dos últimos ${saving.closedCount} meses fechados. O pior foi ${monthLabel(saving.worstMonth)}, com ${percentText(saving.lowestRatio)}.`,
    },
  ];

  const overrun = monthResultsService.envelopeThatMostOverran(results, transactions, envelopes);
  if (overrun !== null) {
    const { envelope, monthsOver } = overrun;
    insights.push({
      tone: "near",
      title: `${envelope.name} passou do limite em ${monthsOver} de ${results.length} meses`,
      text: `O limite é ${Money.ofCents(envelope.budgetInCents).formatWhole()}. Vale subir o limite ou rever esses gastos, em vez de estourar de novo.`,
    });
  }
  return insights;
}

/**
 * A visão "Meses": os últimos 6 meses a partir do primeiro com lançamento (do mais antigo ao atual),
 * a nota do mês parcial e as frases.
 */
export function monthsView(
  transactions: readonly Transaction[],
  envelopes: readonly Envelope[],
  today: string,
): MonthsData {
  const results = monthResultsService.recent(transactions, today);
  return {
    rows: results.map(monthRowView),
    partialNote: partialMonthNote(results, today),
    insights: monthInsights(results, transactions, envelopes),
  };
}
