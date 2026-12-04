import { Money } from "../../../helpers/money";
import { type EnvelopeStatus, LedgerService } from "../../../services/ledger.service";
import {
  type CompletionContext,
  type TaskCompletion,
  TaskCompletionService,
} from "../../../services/task-completion.service";

const ledgerService = new LedgerService();
const taskCompletionService = new TaskCompletionService(ledgerService);

/** O que a folha "Concluir e lançar?" mostra do efeito do lançamento, antes de a pessoa decidir. */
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

/** Os textos da folha de concluir uma tarefa com valor. */
export class CompletionSheet {
  private readonly completion: TaskCompletion;

  constructor(completion: TaskCompletion) {
    this.completion = completion;
  }

  get amountText(): string {
    return Money.ofCents(this.completion.amountInCents).format();
  }

  toPreview(
    context: CompletionContext,
    envelopeId: string | null,
    today: string,
  ): CompletionPreview | null {
    const effect = taskCompletionService.effectOn(this.completion, context, envelopeId, today);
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
}
