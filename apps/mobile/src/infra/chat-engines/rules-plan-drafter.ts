/**
 * Motor provisório do chat: regras de texto, sem IA, só para gastos em frases simples. Existe para o
 * chat funcionar de ponta a ponta antes do modelo treinado, que entra no lugar dele pelo mesmo contrato.
 * Na dúvida, não adivinha: deixa o campo vazio ou responde que não sabe.
 */

import type { PlanDraft } from "../../schemas/plan-draft.schema";
import { PhraseSplitter } from "./phrase-splitter";
import { PieceDraft } from "./piece-draft";
import type { PlanDrafter, PlanDraftRequest } from "./plan-drafter";

export class RulesPlanDrafter implements PlanDrafter {
  readonly engine = "rules";

  async draftPlan({ phrase, envelopeNames }: PlanDraftRequest): Promise<PlanDraft> {
    // "paguei 45 no mercado, 40 no cinema": o verbo vale para os pedaços seguintes.
    let isListingExpenses = false;

    const items = new PhraseSplitter(phrase.normalize("NFC")).pieces.map((text) => {
      const piece = new PieceDraft(text);
      if (piece.asksForTask && !piece.hasSpendingVerb) {
        isListingExpenses = false;
        return piece.toTask();
      }

      const envelopeName = piece.envelopeAmong(envelopeNames);
      const hasAmount = piece.amounts.count > 0;
      const continuesTheList = isListingExpenses && hasAmount;
      const namesSomethingKnown = envelopeName !== null && hasAmount;
      const isExpense =
        !piece.hasOtherIntent && (piece.hasSpendingVerb || continuesTheList || namesSomethingKnown);
      isListingExpenses = isExpense;
      return isExpense ? piece.toExpense(envelopeName) : piece.toUnsupported();
    });

    return { items };
  }
}
