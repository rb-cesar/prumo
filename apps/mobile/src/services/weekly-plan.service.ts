import { daysInMonth } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "../schemas/envelope.schema";
import type { Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import { CycleService } from "./cycle.service";
import { LedgerService } from "./ledger.service";

/** Em "perto do limite" a partir de 85% do plano, como nos envelopes (BR-F04). */
const NEAR_LIMIT_PERCENT = 85;

export type WeeklySpendingTone = "ok" | "near" | "over";

/** O plano de gasto semanal do dia a dia. */
export type WeeklyPlan = Readonly<{ everydayEnvelopeIds: string[]; perWeekInCents: number }>;

/** O gasto do dia a dia no ciclo de hoje contra o plano semanal (BR-H07). */
export type WeekSpending = Readonly<{
  spentInCents: number;
  planInCents: number;
  /** De 0 a 1, para a barra. */
  fillRatio: number;
  tone: WeeklySpendingTone;
}>;

/**
 * doc/business-rules/history.md, BR-H03: a soma dos envelopes do dia a dia, dividida pelos dias do
 * mês e multiplicada por 7, arredondada para baixo.
 */
export class WeeklyPlanService extends ServiceBase {
  private readonly ledgerService: LedgerService;

  private readonly cycleService: CycleService;

  constructor(ledgerService = new LedgerService(), cycleService = new CycleService()) {
    super();
    this.ledgerService = ledgerService;
    this.cycleService = cycleService;
  }

  currentWeekOf(
    envelopes: readonly Envelope[],
    transactions: readonly Transaction[],
    today: string,
  ): WeekSpending {
    const cycle = this.cycleService.containing(today);
    const plan = this.of(envelopes, cycle.start);
    const spentInCents = this.spentIn(plan, transactions, cycle);
    return {
      spentInCents,
      planInCents: plan.perWeekInCents,
      fillRatio: this.fillRatioFor(plan, spentInCents),
      tone: this.toneFor(plan, spentInCents),
    };
  }

  /** `dayInMonth` é um dia do mês a que o plano se refere. */
  of(envelopes: readonly Envelope[], dayInMonth: string): WeeklyPlan {
    const everydayEnvelopes = envelopes.filter((envelope) => !envelope.isFixed);
    const monthlyBudgetInCents = everydayEnvelopes.reduce(
      (total, envelope) => total + envelope.budgetInCents,
      0,
    );
    return {
      everydayEnvelopeIds: everydayEnvelopes.map((envelope) => envelope.id),
      perWeekInCents: Math.floor((monthlyBudgetInCents * 7) / daysInMonth(dayInMonth)),
    };
  }

  /** O gasto do dia a dia entre os dois dias do período, contando as pontas. */
  spentIn(
    plan: WeeklyPlan,
    transactions: readonly Transaction[],
    period: { start: string; end: string },
  ): number {
    const expenses = this.ledgerService.ofKind(transactions, "expense");
    const everyday = this.ledgerService.ofEnvelopes(expenses, plan.everydayEnvelopeIds);
    return this.ledgerService.totalInCents(
      this.ledgerService.between(everyday, period.start, period.end),
    );
  }

  /** Verde até 85% do plano, amarelo a partir daí, vermelho acima do plano. */
  toneFor(plan: WeeklyPlan, spentInCents: number): WeeklySpendingTone {
    if (spentInCents > plan.perWeekInCents) return "over";
    const isNearLimit = spentInCents * 100 >= plan.perWeekInCents * NEAR_LIMIT_PERCENT;
    return isNearLimit && plan.perWeekInCents > 0 ? "near" : "ok";
  }

  /** De 0 a 1, para a barra; sem plano, a barra fica vazia. */
  fillRatioFor(plan: WeeklyPlan, spentInCents: number): number {
    if (plan.perWeekInCents === 0) return 0;
    return Math.min(1, spentInCents / plan.perWeekInCents);
  }
}
