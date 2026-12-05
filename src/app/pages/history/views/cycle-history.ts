import { describeDay } from "../../../../helpers/day-labels";
import { Money } from "../../../../helpers/money";
import type { CycleReview } from "../../../../schemas/cycle-review.schema";
import { CycleService } from "../../../../services/cycle.service";
import {
  type CycleResult,
  type CycleResultsInput,
  CycleResultsService,
} from "../../../../services/cycle-results.service";
import {
  WeeklyPlanService,
  type WeeklySpendingTone,
} from "../../../../services/weekly-plan.service";
import type { InsightView } from "./insight";

const cycleService = new CycleService();
const cycleResultsService = new CycleResultsService();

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

/** A visão "Ciclos" da tela de histórico: linhas, frases e revisões. Imutável. */
export class CycleHistory {
  private readonly input: CycleHistoryInput;
  private readonly results: CycleResult[];
  private readonly weeklyPlanService = new WeeklyPlanService();

  constructor(input: CycleHistoryInput) {
    this.input = input;
    this.results = cycleResultsService.of(input);
  }

  /** O ciclo de hoje primeiro, depois os fechados do mais novo para o mais antigo. */
  toRowViews(): CycleRowView[] {
    return this.results.map((result) => this.rowViewOf(result));
  }

  insights(): InsightView[] {
    const summary = cycleResultsService.closedSummary(this.results);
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

  /** As revisões salvas, da mais nova para a mais antiga. */
  toReviewViews(): ReviewView[] {
    return [...this.input.reviews]
      .sort((first, second) => second.cycleStart.localeCompare(first.cycleStart))
      .map((review) => ({
        cycleStart: review.cycleStart,
        title: `Revisão do ciclo ${cycleService.startingOn(review.cycleStart).label} · ${describeDay(review.savedOn, this.input.today).toLowerCase()}`,
        worked: review.worked,
        hindered: review.hindered,
        changeNext: review.changeNext,
      }));
  }

  /** "Plano do dia a dia: R$ 665 por semana, fora moradia." */
  get weeklyPlanText(): string {
    const plan = this.weeklyPlanService.of(this.input.envelopes, this.input.today);
    return `Plano do dia a dia: ${Money.ofCents(plan.perWeekInCents).formatWhole()} por semana, fora moradia.`;
  }

  private rowViewOf(result: CycleResult): CycleRowView {
    const plan = this.weeklyPlanService.of(this.input.envelopes, result.cycle.start);
    const doneRatio = result.plannedCount === 0 ? 0 : result.doneCount / result.plannedCount;
    return {
      cycleStart: result.cycle.start,
      title: `Ciclo ${result.cycle.label}`,
      isCurrent: result.isCurrent,
      doneText: `${result.doneCount}/${result.plannedCount}`,
      doneRatio,
      isAllDone: result.plannedCount > 0 && result.doneCount === result.plannedCount,
      spentText: Money.ofCents(result.spentInCents).formatWhole(),
      spentRatio: this.weeklyPlanService.fillRatioFor(plan, result.spentInCents),
      spentTone: this.weeklyPlanService.toneFor(plan, result.spentInCents),
    };
  }
}
