import { useState } from "react";
import type { PendingCompletion } from "@/controllers/task-stage-change.controller";
import { Money } from "@/helpers/money";
import { type EnvelopeStatus, LedgerService } from "@/services/ledger.service";
import {
  type CompletionContext,
  type TaskCompletion,
  TaskCompletionService,
} from "@/services/task-completion.service";

const ledgerService = new LedgerService();
const taskCompletionService = new TaskCompletionService(ledgerService);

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

export function completionPreview(
  completion: TaskCompletion,
  context: CompletionContext,
  envelopeId: string | null,
  today: string,
): CompletionPreview | null {
  const effect = taskCompletionService.effectOn(completion, context, envelopeId, today);
  if (effect === null) return null;
  if (effect.kind === "income") {
    return {
      kind: "income",
      balanceNowText: Money.ofCents(effect.balanceNowInCents).format(),
      balanceAfterText: Money.ofCents(effect.balanceAfterInCents).format(),
    };
  }

  const { envelope, spentAfterInCents } = effect;
  return {
    kind: "expense",
    envelopeName: envelope.name,
    afterText: `${Money.ofCents(spentAfterInCents).formatWhole()} de ${Money.ofCents(envelope.budgetInCents).formatWhole()}`,
    fillRatio: Math.min(1, spentAfterInCents / envelope.budgetInCents),
    status: ledgerService.envelopeStatus(envelope, spentAfterInCents),
  };
}

export function useCompleteTaskSheet(pending: PendingCompletion, today: string) {
  const { completion, context, envelopeOptions } = pending;
  const needsEnvelopeChoice = !completion.isIncome && completion.envelopeIdFromTask === null;
  const [chosenEnvelopeId, setChosenEnvelopeId] = useState<string | null>(
    needsEnvelopeChoice ? (envelopeOptions[0]?.id ?? null) : null,
  );
  const preview = completionPreview(completion, context, chosenEnvelopeId, today);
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
