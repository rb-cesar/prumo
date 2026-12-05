import { Money } from "../../../../helpers/money";
import type { ExpensePlan } from "../../../../schemas/expense-plan.schema";
import type {
  AttentionAlert,
  BlockingAlert,
  PlanContext,
} from "../../../../services/card-alerts.service";
import { type EvaluatedCard, ExpensePlanService } from "../../../../services/expense-plan.service";

const expensePlanService = new ExpensePlanService();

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

/** Os cartões do plano como a tela do Chat os mostra. */
export class ExpenseCards {
  private readonly plan: ExpensePlan;

  constructor(plan: ExpensePlan) {
    this.plan = plan;
  }

  toViews(context: PlanContext): ExpenseCardView[] {
    return expensePlanService
      .evaluatedCards(this.plan, context)
      .map((card) => this.toCardView(card, context));
  }

  private toCardView(card: EvaluatedCard, context: PlanContext): ExpenseCardView {
    const envelope = context.envelopes.find((candidate) => candidate.id === card.envelopeId);
    const isSuggestion = envelope !== undefined && card.envelopeId === card.suggestedEnvelopeId;
    const envelopeText =
      envelope === undefined ? "" : `${envelope.name}${isSuggestion ? " (sugestão)" : ""} · `;

    let afterSavingText: string | null = null;
    if (envelope !== undefined && card.envelopeTotalAfterInCents !== null) {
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
      attentionTexts: card.attention.map((alert) => this.describeAttentionAlert(alert)),
      wasUnmarkedByNewAlert: card.wasUnmarkedByNewAlert,
      afterSavingText,
    };
  }

  private describeAttentionAlert(alert: AttentionAlert): string {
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
}
