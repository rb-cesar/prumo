import { Money } from "@prumo/shared/helpers/money";
import type {
  AttentionAlert,
  BlockingAlert,
  EvaluatedExpenseCard,
} from "@prumo/shared/schemas/chat.schema";
import type { CardEdit } from "@/stores/chat.store";

export type ExpenseCardView = {
  id: string;
  /** A descrição, ou "Gasto" enquanto não há uma. */
  title: string;
  description: string;
  amountText: string;
  formattedAmount: string;
  envelopeId: string | null;
  /** "Lazer (sugestão) · hoje" */
  detailText: string;
  suggestedEnvelopeId: string | null;
  isMarked: boolean;
  isBlocked: boolean;
  missingAmount: boolean;
  missingDescription: boolean;
  /** "Falta resolver: escolha o envelope." */
  blockingText: string | null;
  attentionTexts: string[];
  wasUnmarkedByNewAlert: boolean;
  /** "Depois de gravar: Mercado R$ 681 de R$ 1.100." Só no cartão marcado. */
  afterSavingText: string | null;
};

const BLOCKING_TEXTS: Record<BlockingAlert, string> = {
  "missing-amount": "informe o valor",
  "missing-description": "escreva uma descrição",
  "missing-envelope": "escolha o envelope",
};

function describeAttentionAlert(alert: AttentionAlert): string {
  if (alert.kind === "another-day") {
    return "Você falou de outro dia, mas o gasto será gravado com a data de hoje.";
  }
  if (alert.kind === "over-budget") {
    const total = Money.ofCents(alert.totalInCents).format();
    const budget = Money.ofCents(alert.budgetInCents).format();
    return `Com este gasto, ${alert.envelopeName} vai a ${total} de ${budget}, acima do limite.`;
  }
  if (alert.kind === "negative-balance") {
    return `O saldo em conta ficaria negativo: ${Money.ofCents(alert.balanceInCents).format()}.`;
  }
  return "Já há um gasto de hoje com este valor neste envelope.";
}

function toView(card: EvaluatedExpenseCard): ExpenseCardView {
  const { envelope } = card;
  const isSuggestion = envelope !== null && card.envelopeId === card.suggestedEnvelopeId;
  const envelopeText =
    envelope === null ? "" : `${envelope.name}${isSuggestion ? " (sugestão)" : ""} · `;

  let afterSavingText: string | null = null;
  if (envelope !== null && card.envelopeTotalAfterInCents !== null) {
    const totalText = Money.ofCents(card.envelopeTotalAfterInCents).formatWhole();
    const budgetText = Money.ofCents(envelope.budgetInCents).formatWhole();
    afterSavingText = `Depois de gravar: ${envelope.name} ${totalText} de ${budgetText}.`;
  }

  const { blocking, amountInCents } = card;
  return {
    id: card.id,
    title: card.description.trim() === "" ? "Gasto" : card.description.trim(),
    description: card.description,
    amountText: card.amountText,
    formattedAmount: amountInCents === null ? "R$ —" : Money.ofCents(amountInCents).format(),
    envelopeId: card.envelopeId,
    detailText: `${envelopeText}hoje`,
    suggestedEnvelopeId: card.suggestedEnvelopeId,
    isMarked: card.isMarked,
    isBlocked: blocking.length > 0,
    missingAmount: blocking.includes("missing-amount"),
    missingDescription: blocking.includes("missing-description"),
    blockingText:
      blocking.length === 0
        ? null
        : `Falta resolver: ${blocking.map((alert) => BLOCKING_TEXTS[alert]).join(", ")}.`,
    attentionTexts: card.attention.map(describeAttentionAlert),
    wasUnmarkedByNewAlert: card.wasUnmarkedByNewAlert,
    afterSavingText,
  };
}

/** O que está sendo digitado aparece antes de a API responder. */
function toViews(
  cards: readonly EvaluatedExpenseCard[],
  edits: Record<string, CardEdit>,
): ExpenseCardView[] {
  return cards.map((card) => {
    const { description, amountText, envelopeId } = { ...card, ...edits[card.id] };
    return toView({ ...card, description, amountText, envelopeId });
  });
}

export const expenseCardMapper = { toViews };
