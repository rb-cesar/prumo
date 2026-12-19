import { Money } from "@prumo/shared/helpers/money";
import type { ReviewedCard } from "../schemas/chat-request.schema";
import type { Envelope } from "../schemas/envelope.schema";
import type {
  DraftedExpense,
  ExpenseCard,
  ExpenseCardChange,
  ExpensePlan,
} from "../schemas/expense-plan.schema";
import { ServiceBase } from "./_service.base";
import {
  type AttentionAlert,
  type BlockingAlert,
  CardAlertsService,
  type ExpenseToCheck,
  type PlanContext,
  type PlannedSpending,
} from "./card-alerts.service";
import { PhraseService } from "./phrase.service";

/** Um cartão já conferido: o estado dele, os avisos e o efeito de gravar. Sem textos de tela. */
export type EvaluatedCard = {
  id: string;
  description: string;
  amountText: string;
  amountInCents: number | null;
  envelopeId: string | null;
  /** O envelope escolhido; `null` enquanto não há um. */
  envelope: Envelope | null;
  suggestedEnvelopeId: string | null;
  isMarked: boolean;
  wasUnmarkedByNewAlert: boolean;
  blocking: BlockingAlert[];
  attention: AttentionAlert[];
  /** Quanto o envelope terá no mês depois de gravar; só no cartão marcado e com envelope. */
  envelopeTotalAfterInCents: number | null;
};

/** O que vira lançamento quando a pessoa confirma. */
export type ConfirmedExpense = {
  id: string;
  amountInCents: number;
  description: string;
  envelopeId: string;
};

type CardEvaluation = {
  card: ExpenseCard;
  blocking: BlockingAlert[];
  attention: AttentionAlert[];
  /** O gasto do cartão e os marcados antes dele, na ordem do plano: a base dos avisos. */
  expense: ExpenseToCheck;
  markedBefore: PlannedSpending[];
};

function amountInCentsOf(card: ExpenseCard): number | null {
  const cents = Money.parse(card.amountText)?.cents ?? 0;
  return cents > 0 ? cents : null;
}

function amountTextOf(amountInCents: number | null): string {
  return amountInCents === null ? "" : (amountInCents / 100).toFixed(2).replace(".", ",");
}

function sameName(first: string, second: string): boolean {
  return first.localeCompare(second, "pt-BR", { sensitivity: "base" }) === 0;
}

/** O que se faz com os cartões de gasto em conferência. Cada mudança devolve outro plano. */
export class ExpensePlanService extends ServiceBase {
  private readonly cardAlertsService: CardAlertsService;
  private readonly phraseService: PhraseService;

  constructor(cardAlertsService = new CardAlertsService(), phraseService = new PhraseService()) {
    super();
    this.cardAlertsService = cardAlertsService;
    this.phraseService = phraseService;
  }

  markedCount(plan: ExpensePlan): number {
    return plan.filter((card) => card.isMarked).length;
  }

  /** Acrescenta os gastos de uma frase. Sem aviso, o cartão nasce marcado (BR-C04). */
  add(
    plan: ExpensePlan,
    phrase: string,
    drafted: readonly DraftedExpense[],
    context: PlanContext,
  ): ExpensePlan {
    // Se a frase fala de outro dia e não dá para saber de qual gasto, todos avisam.
    const dayIsUnattributed =
      this.phraseService.mentionsAnotherDay(phrase) &&
      !drafted.some((expense) => this.phraseService.mentionsAnotherDay(expense.sourceText));
    const isFromAnotherDay = this.phraseService.saidOnAnotherDay(
      drafted.map((expense) => expense.sourceText),
    );

    const newCards = drafted.map((expense, position): ExpenseCard => {
      const envelope = context.envelopes.find(
        (candidate) =>
          expense.envelopeName !== null && sameName(candidate.name, expense.envelopeName),
      );
      return {
        id: expense.id,
        description: expense.description,
        amountText: amountTextOf(expense.amountInCents),
        envelopeId: envelope?.id ?? null,
        suggestedEnvelopeId: envelope?.id ?? null,
        saidAnotherDay: dayIsUnattributed || isFromAnotherDay[position] === true,
        isMarked: false,
        seenAttention: [],
        wasUnmarkedByNewAlert: false,
      };
    });

    return this.settledWith([...plan, ...newCards], context, new Set(newCards.map(({ id }) => id)));
  }

  /** Marcar não grava nada. Quem marca um cartão com aviso passa a tê-lo visto. */
  toggle(plan: ExpensePlan, cardId: string, context: PlanContext): ExpensePlan {
    const current = this.settle(plan, context).find((evaluation) => evaluation.card.id === cardId);
    if (current === undefined) return plan;
    if (!current.card.isMarked && current.blocking.length > 0) return plan;

    const cards = plan.map((card) =>
      card.id === cardId
        ? {
            ...card,
            isMarked: !current.card.isMarked,
            seenAttention: current.attention.map((alert) => alert.kind),
            wasUnmarkedByNewAlert: false,
          }
        : card,
    );
    return this.settledWith(cards, context);
  }

  /** Ajustar um cartão refaz as validações e os avisos (BR-C11). */
  change(
    plan: ExpensePlan,
    cardId: string,
    change: ExpenseCardChange,
    context: PlanContext,
  ): ExpensePlan {
    const wasBlocked = this.settle(plan, context).some(
      (evaluation) => evaluation.card.id === cardId && evaluation.blocking.length > 0,
    );
    const cards = plan.map((card) => (card.id === cardId ? { ...card, ...change } : card));
    return this.settledWith(cards, context, new Set(wasBlocked ? [cardId] : []));
  }

  /**
   * Reaplica as regras de marcação, por exemplo quando o que está gravado muda. `markIfClean` são os
   * cartões que nascem agora, ou que acabaram de ser resolvidos.
   */
  settledWith(
    plan: ExpensePlan,
    context: PlanContext,
    markIfClean?: ReadonlySet<string>,
  ): ExpensePlan {
    return this.settle(plan, context, markIfClean).map((evaluation) => evaluation.card);
  }

  evaluatedCards(plan: ExpensePlan, context: PlanContext): EvaluatedCard[] {
    return this.settle(plan, context).map(
      ({ card, blocking, attention, expense, markedBefore }) => ({
        id: card.id,
        description: card.description,
        amountText: card.amountText,
        amountInCents: expense.amountInCents,
        envelopeId: card.envelopeId,
        envelope: context.envelopes.find((candidate) => candidate.id === card.envelopeId) ?? null,
        suggestedEnvelopeId: card.suggestedEnvelopeId,
        isMarked: card.isMarked,
        wasUnmarkedByNewAlert: card.wasUnmarkedByNewAlert,
        blocking,
        attention,
        envelopeTotalAfterInCents: card.isMarked
          ? this.cardAlertsService.envelopeTotalAfterInCents(expense, markedBefore, context)
          : null,
      }),
    );
  }

  /** Só os marcados; o resto é descartado. */
  confirmedExpenses(plan: ExpensePlan): ConfirmedExpense[] {
    return plan.flatMap((card) => {
      const amountInCents = amountInCentsOf(card);
      if (!card.isMarked || amountInCents === null || card.envelopeId === null) return [];
      return [
        {
          id: card.id,
          amountInCents,
          description: card.description.trim(),
          envelopeId: card.envelopeId,
        },
      ];
    });
  }

  /** Como os cartões indicados estão agora, na ordem pedida, marcados ou não. */
  reviewedCards(
    plan: ExpensePlan,
    cardIds: readonly string[],
    context: PlanContext,
  ): ReviewedCard[] {
    return cardIds.flatMap((cardId) => {
      const card = plan.find((candidate) => candidate.id === cardId);
      if (card === undefined) return [];
      const envelope = context.envelopes.find((candidate) => candidate.id === card.envelopeId);
      return [
        {
          description: card.description.trim(),
          amountInCents: amountInCentsOf(card),
          envelopeName: envelope?.name ?? null,
          wasMarked: card.isMarked,
        },
      ];
    });
  }

  /** Os valores ditos que não estão em nenhum cartão (BR-C03). Cada cartão cobre um valor. */
  amountsLeftOut(plan: ExpensePlan, writtenAmounts: readonly number[]): number[] {
    const covered = plan.flatMap((card) => amountInCentsOf(card) ?? []);
    return this.phraseService.withoutCovered(writtenAmounts, covered);
  }

  /**
   * Passa pelos cartões na ordem, aplicando as regras de marcação. Cada um é avaliado junto com os
   * marcados antes dele, então quem estoura o envelope é o cartão que passa do limite.
   */
  private settle(
    plan: ExpensePlan,
    context: PlanContext,
    markIfClean: ReadonlySet<string> = new Set(),
  ): CardEvaluation[] {
    const markedSoFar: PlannedSpending[] = [];
    return plan.map((card) => {
      const evaluation = this.evaluate(card, [...markedSoFar], context);
      const attentionKinds = evaluation.attention.map((alert) => alert.kind);
      const isBlocked = evaluation.blocking.length > 0;
      const isClean = !isBlocked && attentionKinds.length === 0;
      const hasUnseenAlert = attentionKinds.some((kind) => !card.seenAttention.includes(kind));

      const isBornOrSolvedClean = markIfClean.has(card.id) && isClean;
      const losesMark = card.isMarked && (isBlocked || hasUnseenAlert);
      const isMarked = isBornOrSolvedClean || (card.isMarked && !losesMark);

      const settledCard: ExpenseCard = {
        ...card,
        isMarked,
        seenAttention: card.seenAttention.filter((kind) => attentionKinds.includes(kind)),
        wasUnmarkedByNewAlert:
          !isMarked && (card.wasUnmarkedByNewAlert || (losesMark && !isBlocked)),
      };
      const { amountInCents } = evaluation.expense;
      if (isMarked && amountInCents !== null && card.envelopeId !== null) {
        markedSoFar.push({ envelopeId: card.envelopeId, amountInCents });
      }
      return { ...evaluation, card: settledCard };
    });
  }

  private evaluate(
    card: ExpenseCard,
    markedBefore: PlannedSpending[],
    context: PlanContext,
  ): CardEvaluation {
    const expense: ExpenseToCheck = {
      amountInCents: amountInCentsOf(card),
      description: card.description,
      envelopeId: card.envelopeId,
      saidAnotherDay: card.saidAnotherDay,
    };
    return {
      card,
      expense,
      markedBefore,
      blocking: this.cardAlertsService.blockingOf(expense),
      attention: this.cardAlertsService.attentionOf(expense, markedBefore, context),
    };
  }
}
