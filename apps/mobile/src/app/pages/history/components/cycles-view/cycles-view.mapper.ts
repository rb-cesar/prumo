import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { WeeklySpendingTone } from "@prumo/shared/schemas/finance.schema";
import type { HistoryResponse } from "@prumo/shared/schemas/history.schema";
import type { InsightView } from "@/app/pages/history/components/insight-card";

type HistoryCycles = HistoryResponse["cycles"];

export type CycleRowView = {
  /** O domingo que começa o ciclo. */
  cycleStart: string;
  /** "Ciclo 22 a 28 nov". */
  title: string;
  isCurrent: boolean;
  /** "3/9". */
  doneText: string;
  doneRatio: number;
  /** Todas as tarefas do ciclo foram concluídas. */
  isAllDone: boolean;
  /** "R$ 412", o gasto do dia a dia no ciclo. */
  spentText: string;
  spentRatio: number;
  spentTone: WeeklySpendingTone;
};

export type ReviewView = {
  cycleStart: string;
  /** "Revisão do ciclo 22 a 28 nov · sáb, 28 nov". */
  title: string;
  worked: string;
  hindered: string;
  changeNext: string;
};

export type CyclesData = {
  /** O ciclo de hoje primeiro, depois os fechados do mais novo para o mais antigo. */
  rows: CycleRowView[];
  insights: InsightView[];
  /** As revisões salvas, da mais nova para a mais antiga. */
  reviews: ReviewView[];
  /** "Plano do dia a dia: R$ 665 por semana, fora moradia." */
  weeklyPlanText: string;
};

function cycleRowView(result: HistoryCycles["results"][number]): CycleRowView {
  const doneRatio = result.plannedCount === 0 ? 0 : result.doneCount / result.plannedCount;
  return {
    cycleStart: result.cycle.start,
    title: `Ciclo ${result.cycle.label}`,
    isCurrent: result.isCurrent,
    doneText: `${result.doneCount}/${result.plannedCount}`,
    doneRatio,
    isAllDone: result.plannedCount > 0 && result.doneCount === result.plannedCount,
    spentText: Money.ofCents(result.spentInCents).formatWhole(),
    spentRatio: result.spentRatio,
    spentTone: result.spentTone,
  };
}

function cycleInsights(summary: HistoryCycles["summary"]): InsightView[] {
  if (summary === null) return [];

  const insights: InsightView[] = [
    {
      tone: "steel",
      title: `Você concluiu ${Math.round(summary.doneRatio * 100)}% do que planejou`,
      text: `Nos últimos ${summary.closedCount} ciclos. Seu melhor ciclo fechou ${summary.bestThroughput} tarefas; planejar bem mais que isso costuma não fechar.`,
    },
  ];
  const lower = summary.lowerSpendingWhenAllDone;
  if (lower !== null) {
    insights.push({
      tone: "pos",
      title: "Semana organizada, gasto menor",
      text: `Nos ${lower.allDoneCount} ciclos em que você fechou tudo, o gasto do dia a dia foi em média ${Money.ofCents(Math.round(lower.differenceInCents)).formatWhole()} menor.`,
    });
  }
  return insights;
}

function reviewViews(reviews: HistoryCycles["reviews"], today: string): ReviewView[] {
  return reviews.map(({ cycleLabel, ...review }) => ({
    cycleStart: review.cycleStart,
    title: `Revisão do ciclo ${cycleLabel} · ${describeDay(review.savedOn, today).toLowerCase()}`,
    worked: review.worked,
    hindered: review.hindered,
    changeNext: review.changeNext,
  }));
}

/** A visão "Ciclos": linhas, frases, revisões e o plano da semana. */
function toView(cycles: HistoryCycles, today: string): CyclesData {
  return {
    rows: cycles.results.map(cycleRowView),
    insights: cycleInsights(cycles.summary),
    reviews: reviewViews(cycles.reviews, today),
    weeklyPlanText: `Plano do dia a dia: ${Money.ofCents(cycles.weeklyPlanInCents).formatWhole()} por semana, fora moradia.`,
  };
}

export const cyclesViewMapper = { toView };
