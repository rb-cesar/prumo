import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import type {
  CompletionEffect,
  EnvelopeStatus,
  PendingCompletion,
} from "@/controllers/task-stage-change.controller";

/** O que a folha mostra do efeito do lançamento, antes de a pessoa decidir. */
export type CompletionPreview =
  | { kind: "income"; balanceNowText: string; balanceAfterText: string }
  | {
      kind: "expense";
      envelopeName: string;
      /** "R$ 550 de R$ 1.100" */
      afterText: string;
      fillRatio: number;
      status: EnvelopeStatus;
    };

export function completionPreview(effect: CompletionEffect | null): CompletionPreview | null {
  if (effect === null) return null;
  if (effect.kind === "income") {
    return {
      kind: "income",
      balanceNowText: Money.ofCents(effect.balanceNowInCents).format(),
      balanceAfterText: Money.ofCents(effect.balanceAfterInCents).format(),
    };
  }

  const { envelope, spentAfterInCents, status } = effect;
  return {
    kind: "expense",
    envelopeName: envelope.name,
    afterText: `${Money.ofCents(spentAfterInCents).formatWhole()} de ${Money.ofCents(envelope.budgetInCents).formatWhole()}`,
    fillRatio: Math.min(1, spentAfterInCents / envelope.budgetInCents),
    status,
  };
}

export function useCompleteTaskSheet(pending: PendingCompletion) {
  const { completion, effectOf, envelopeOptions } = pending;
  const needsEnvelopeChoice = !completion.isIncome && completion.envelopeIdFromTask === null;
  const [chosenEnvelopeId, setChosenEnvelopeId] = useState<string | null>(
    needsEnvelopeChoice ? (envelopeOptions[0]?.id ?? null) : null,
  );
  const preview = completionPreview(effectOf(chosenEnvelopeId));
  const amountText = Money.ofCents(completion.amountInCents).format();

  return {
    view: {
      title: completion.title,
      questionText: completion.isIncome
        ? `Registrar ${amountText} como receita?`
        : `Registrar ${amountText} como gasto?`,
      needsEnvelopeChoice,
      envelopeOptions,
      chosenEnvelopeId,
      preview,
      canPost: completion.isIncome || preview !== null,
    },
    actions: { chooseEnvelope: setChosenEnvelopeId },
  };
}
