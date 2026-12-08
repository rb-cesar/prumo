import type { InsightView } from "@/app/pages/history/components/insight-card";
import { describeDay } from "@/helpers/day-labels";
import { Money } from "@/helpers/money";
import type { CycleReview } from "@/schemas/cycle-review.schema";
import { CycleService } from "@/services/cycle.service";
import {
  type CycleResult,
  type CycleResultsInput,
  CycleResultsService,
} from "@/services/cycle-results.service";
import { WeeklyPlanService, type WeeklySpendingTone } from "@/services/weekly-plan.service";

const cycleService = new CycleService();
const cycleResultsService = new CycleResultsService();
const weeklyPlanService = new WeeklyPlanService();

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

export type CycleHistoryInput = CycleResultsInput & { reviews: readonly CycleReview[] };

export type CyclesData = {
  /** O ciclo de hoje primeiro, depois os fechados do mais novo para o mais antigo. */
  rows: CycleRowView[];
  insights: InsightView[];
  /** As revisões salvas, da mais nova para a mais antiga. */
  reviews: ReviewView[];
  /** "Plano do dia a dia: R$ 665 por semana, fora moradia." */
  weeklyPlanText: string;
};

function cycleRowView(result: CycleResult, input: CycleHistoryInput): CycleRowView {
  const plan = weeklyPlanService.of(input.envelopes, result.cycle.start);
  const doneRatio = result.plannedCount === 0 ? 0 : result.doneCount / result.plannedCount;
  return {
    cycleStart: result.cycle.start,
    title: `Ciclo ${result.cycle.label}`,
    isCurrent: result.isCurrent,
    doneText: `${result.doneCount}/${result.plannedCount}`,
    doneRatio,
    isAllDone: result.plannedCount > 0 && result.doneCount === result.plannedCount,
    spentText: Money.ofCents(result.spentInCents).formatWhole(),
    spentRatio: weeklyPlanService.fillRatioFor(plan, result.spentInCents),
    spentTone: weeklyPlanService.toneFor(plan, result.spentInCents),
  };
}

function cycleInsights(results: CycleResult[]): InsightView[] {
  const summary = cycleResultsService.closedSummary(results);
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

function reviewViews(input: CycleHistoryInput): ReviewView[] {
  return [...input.reviews]
    .sort((first, second) => second.cycleStart.localeCompare(first.cycleStart))
    .map((review) => ({
      cycleStart: review.cycleStart,
      title: `Revisão do ciclo ${cycleService.startingOn(review.cycleStart).label} · ${describeDay(review.savedOn, input.today).toLowerCase()}`,
      worked: review.worked,
      hindered: review.hindered,
      changeNext: review.changeNext,
    }));
}

/** A visão "Ciclos": linhas, frases, revisões e o plano da semana. */
export function cyclesView(input: CycleHistoryInput): CyclesData {
  const results = cycleResultsService.of(input);
  const plan = weeklyPlanService.of(input.envelopes, input.today);
  return {
    rows: results.map((result) => cycleRowView(result, input)),
    insights: cycleInsights(results),
    reviews: reviewViews(input),
    weeklyPlanText: `Plano do dia a dia: ${Money.ofCents(plan.perWeekInCents).formatWhole()} por semana, fora moradia.`,
  };
}
