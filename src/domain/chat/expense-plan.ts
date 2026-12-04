/** O plano de gastos que a pessoa confere antes de gravar (chat.md, BR-C02, BR-C04 e BR-C11). */

import { Money } from "../../helpers/money";
import {
  type AttentionAlert,
  type AttentionKind,
  type BlockingAlert,
  CardAlerts,
  type PlanContext,
  type PlannedSpending,
} from "./card-alerts";
import type { ReviewedCard } from "./chat-request";
import { Phrase } from "./phrase";

/** Um gasto como veio do motor, já com o id que o lançamento vai ter. */
export type DraftedExpense = {
  id: string;
  /** O pedaço da frase que virou este gasto. */
  sourceText: string;
  description: string;
  amountInCents: number | null;
  envelopeName: string | null;
};

type ExpenseCard = {
  id: string;
  description: string;
  /** Como está no campo; o valor em centavos sai daqui. */
  amountText: string;
  envelopeId: string | null;
  suggestedEnvelopeId: string | null;
  saidAnotherDay: boolean;
  isMarked: boolean;
  /** Avisos que a pessoa já viu quando marcou. Um aviso fora desta lista desmarca o cartão. */
  seenAttention: AttentionKind[];
  wasUnmarkedByNewAlert: boolean;
};

export type ExpenseCardChange = Partial<
  Pick<ExpenseCard, "description" | "amountText" | "envelopeId">
>;

/** Um cartão já conferido: o estado dele, os avisos e o efeito de gravar. Sem textos de tela. */
export type EvaluatedCard = {
  id: string;
  description: string;
  amountText: string;
  amountInCents: number | null;
  envelopeId: string | null;
  suggestedEnvelopeId: string | null;
  isMarked: boolean;
  wasUnmarkedByNewAlert: boolean;
  blocking: BlockingAlert[];
  attention: AttentionAlert[];
  /** Quanto o envelope terá no mês depois de gravar; só no cartão marcado e com envelope. */
  envelopeTotalAfterInCents: number | null;
};

/** O que vai para a action quando a pessoa confirma. */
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
  /** Os avisos, calculados com os marcados antes deste, na ordem do plano. */
  alerts: CardAlerts;
};

function amountInCentsOf(card: ExpenseCard): number | null {
  const cents = Money.parse(card.amountText)?.cents ?? 0;
  return cents > 0 ? cents : null;
}

function amountTextOf(amountInCents: number | null): string {
  return amountInCents === null ? "" : (amountInCents / 100).toFixed(2).replace(".", ",");
}

function evaluate(
  card: ExpenseCard,
  markedBefore: PlannedSpending[],
  context: PlanContext,
): CardEvaluation {
  const expense = {
    amountInCents: amountInCentsOf(card),
    description: card.description,
    envelopeId: card.envelopeId,
    saidAnotherDay: card.saidAnotherDay,
  };
  const alerts = new CardAlerts(expense, markedBefore, context);
  return { card, alerts, blocking: alerts.blocking, attention: alerts.attention };
}

/**
 * Passa pelos cartões na ordem, aplicando as regras de marcação. Cada um é avaliado junto com os
 * marcados antes dele, então quem estoura o envelope é o cartão que passa do limite.
 * `markIfClean` são os que nascem agora, ou que acabaram de ser resolvidos.
 */
function settle(
  cards: readonly ExpenseCard[],
  context: PlanContext,
  markIfClean: ReadonlySet<string> = new Set(),
): CardEvaluation[] {
  const markedSoFar: PlannedSpending[] = [];
  return cards.map((card) => {
    const evaluation = evaluate(card, [...markedSoFar], context);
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
      wasUnmarkedByNewAlert: !isMarked && (card.wasUnmarkedByNewAlert || (losesMark && !isBlocked)),
    };
    const amountInCents = amountInCentsOf(card);
    if (isMarked && amountInCents !== null && card.envelopeId !== null) {
      markedSoFar.push({ envelopeId: card.envelopeId, amountInCents });
    }
    return { ...evaluation, card: settledCard };
  });
}

function sameName(first: string, second: string): boolean {
  return first.localeCompare(second, "pt-BR", { sensitivity: "base" }) === 0;
}

/** Plano imutável: cada mudança devolve outro. */
export class ExpensePlan {
  private readonly cards: readonly ExpenseCard[];

  private constructor(cards: readonly ExpenseCard[]) {
    this.cards = cards;
  }

  static empty(): ExpensePlan {
    return new ExpensePlan([]);
  }

  get size(): number {
    return this.cards.length;
  }

  get markedCount(): number {
    return this.cards.filter((card) => card.isMarked).length;
  }

  /** Acrescenta os gastos de uma frase. Sem aviso, o cartão nasce marcado (BR-C04). */
  add(phrase: string, drafted: readonly DraftedExpense[], context: PlanContext): ExpensePlan {
    // Se a frase fala de outro dia e não dá para saber de qual gasto, todos avisam.
    const dayIsUnattributed =
      new Phrase(phrase).mentionsAnotherDay &&
      !drafted.some((expense) => new Phrase(expense.sourceText).mentionsAnotherDay);
    const isFromAnotherDay = Phrase.saidOnAnotherDay(drafted.map((expense) => expense.sourceText));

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

    return this.settled(
      [...this.cards, ...newCards],
      context,
      new Set(newCards.map((card) => card.id)),
    );
  }

  /** Marcar não grava nada. Quem marca um cartão com aviso passa a tê-lo visto. */
  toggle(cardId: string, context: PlanContext): ExpensePlan {
    const current = settle(this.cards, context).find((evaluation) => evaluation.card.id === cardId);
    if (current === undefined) return this;
    if (!current.card.isMarked && current.blocking.length > 0) return this;

    const cards = this.cards.map((card) =>
      card.id === cardId
        ? {
            ...card,
            isMarked: !current.card.isMarked,
            seenAttention: current.attention.map((alert) => alert.kind),
            wasUnmarkedByNewAlert: false,
          }
        : card,
    );
    return this.settled(cards, context);
  }

  /** Ajustar um cartão refaz as validações e os avisos (BR-C11). */
  change(cardId: string, change: ExpenseCardChange, context: PlanContext): ExpensePlan {
    const wasBlocked = settle(this.cards, context).some(
      (evaluation) => evaluation.card.id === cardId && evaluation.blocking.length > 0,
    );
    const cards = this.cards.map((card) => (card.id === cardId ? { ...card, ...change } : card));
    return this.settled(cards, context, new Set(wasBlocked ? [cardId] : []));
  }

  /** Reaplica as regras de marcação quando o que está gravado muda. */
  settledWith(context: PlanContext): ExpensePlan {
    return this.settled(this.cards, context);
  }

  evaluatedCards(context: PlanContext): EvaluatedCard[] {
    return settle(this.cards, context).map(({ card, blocking, attention, alerts }) => {
      return {
        id: card.id,
        description: card.description,
        amountText: card.amountText,
        amountInCents: amountInCentsOf(card),
        envelopeId: card.envelopeId,
        suggestedEnvelopeId: card.suggestedEnvelopeId,
        isMarked: card.isMarked,
        wasUnmarkedByNewAlert: card.wasUnmarkedByNewAlert,
        blocking,
        attention,
        envelopeTotalAfterInCents: card.isMarked ? alerts.envelopeTotalAfterInCents : null,
      };
    });
  }

  /** Só os marcados; o resto é descartado. */
  confirmedExpenses(): ConfirmedExpense[] {
    return this.cards.flatMap((card) => {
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
  reviewedCards(cardIds: readonly string[], context: PlanContext): ReviewedCard[] {
    return cardIds.flatMap((cardId) => {
      const card = this.cards.find((candidate) => candidate.id === cardId);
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
  amountsLeftOut(writtenAmounts: readonly number[]): number[] {
    const uncovered = [...writtenAmounts];
    for (const card of this.cards) {
      const position = uncovered.indexOf(amountInCentsOf(card) ?? -1);
      if (position !== -1) uncovered.splice(position, 1);
    }
    return uncovered;
  }

  private settled(
    cards: readonly ExpenseCard[],
    context: PlanContext,
    markIfClean?: ReadonlySet<string>,
  ): ExpensePlan {
    return new ExpensePlan(
      settle(cards, context, markIfClean).map((evaluation) => evaluation.card),
    );
  }
}
