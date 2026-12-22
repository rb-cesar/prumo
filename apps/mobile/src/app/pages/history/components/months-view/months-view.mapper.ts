import { describeMonth, shortMonthName } from "@prumo/shared/helpers/day-labels";
import { monthOf, parseIsoDate } from "@prumo/shared/helpers/iso-date";
import { Money } from "@prumo/shared/helpers/money";
import type { HistoryResponse, MonthResult } from "@prumo/shared/schemas/history.schema";
import type { InsightView } from "@/app/pages/history/components/insight-card";

type HistoryMonths = HistoryResponse["months"];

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

function monthInsights({ results, saving, overrun }: HistoryMonths): InsightView[] {
  if (saving === null) return [];

  const insights: InsightView[] = [
    {
      tone: "steel",
      title: `Você guarda ${percentText(saving.averageRatio)} da renda`,
      text: `Média dos últimos ${saving.closedCount} meses fechados. O pior foi ${monthLabel(saving.worstMonth)}, com ${percentText(saving.lowestRatio)}.`,
    },
  ];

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

/** A visão "Meses": as linhas, a nota do mês parcial e as frases. */
function toView(months: HistoryMonths, today: string): MonthsData {
  return {
    rows: months.results.map(monthRowView),
    partialNote: partialMonthNote(months.results, today),
    insights: monthInsights(months),
  };
}

export const monthsViewMapper = { toView };
