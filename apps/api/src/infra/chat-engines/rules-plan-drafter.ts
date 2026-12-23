import type { PlanDraft } from "../../schemas/plan-draft.schema.ts";
import { PhraseSplitter } from "./phrase-splitter.ts";
import { PieceDraft } from "./piece-draft.ts";
import type { PlanDrafter, PlanDraftRequest, PlanDraftResult } from "./plan-drafter.ts";

/** Regras de texto, para frases simples. Na dúvida, deixa o campo vazio ou diz que não sabe. */
export class RulesPlanDrafter implements PlanDrafter {
  async draftPlan({ phrase, envelopeNames }: PlanDraftRequest): Promise<PlanDraftResult> {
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

    const draft: PlanDraft = { items };
    return { engine: "rules", response: draft };
  }
}
