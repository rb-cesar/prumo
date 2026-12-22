import { Money } from "@prumo/shared/helpers/money";
import type { EnvelopeStatus } from "@prumo/shared/schemas/finance.schema";
import type { TaskCompletion } from "@prumo/shared/schemas/task.schema";

/** O que o lançamento mudaria, para a pessoa ver antes de decidir. */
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

export type CompleteTaskView = {
  title: string;
  questionText: string;
  needsEnvelopeChoice: boolean;
  envelopeOptions: Array<{ id: string; name: string }>;
  preview: CompletionPreview | null;
  canPost: boolean;
};

function previewOf(
  { balance, envelopes, envelopeIdFromTask }: TaskCompletion,
  chosenEnvelopeId: string | null,
): CompletionPreview | null {
  if (balance !== null) {
    return {
      kind: "income",
      balanceNowText: Money.ofCents(balance.nowInCents).format(),
      balanceAfterText: Money.ofCents(balance.afterInCents).format(),
    };
  }

  const wantedId = envelopeIdFromTask ?? chosenEnvelopeId;
  const envelope = envelopes.find((candidate) => candidate.id === wantedId);
  if (envelope === undefined) return null;
  const { name, budgetInCents, spentAfterInCents, status } = envelope;
  return {
    kind: "expense",
    envelopeName: name,
    afterText: `${Money.ofCents(spentAfterInCents).formatWhole()} de ${Money.ofCents(budgetInCents).formatWhole()}`,
    fillRatio: Math.min(1, spentAfterInCents / budgetInCents),
    status,
  };
}

function toView(completion: TaskCompletion, chosenEnvelopeId: string | null): CompleteTaskView {
  const isIncome = completion.direction === "income";
  const amountText = Money.ofCents(completion.amountInCents).format();
  const preview = previewOf(completion, chosenEnvelopeId);
  return {
    title: completion.title,
    questionText: `Registrar ${amountText} como ${isIncome ? "receita" : "gasto"}?`,
    needsEnvelopeChoice: !isIncome && completion.envelopeIdFromTask === null,
    envelopeOptions: completion.envelopes.map(({ id, name }) => ({ id, name })),
    preview,
    canPost: isIncome || preview !== null,
  };
}

export const completeTaskSheetMapper = { toView };
