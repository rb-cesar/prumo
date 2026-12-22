import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "@prumo/shared/schemas/envelope.schema";
import type { Task, TaskCompletion, TaskRefusal } from "@prumo/shared/schemas/task.schema";
import type { Transaction } from "@prumo/shared/schemas/transaction.schema";
import { ValidationError } from "../helpers/application-error.ts";
import type { LedgerService } from "./ledger.service.ts";

/** Onde estão as contas do financeiro, para calcular o efeito de lançar. */
export type CompletionContext = {
  envelopes: readonly Envelope[];
  transactions: readonly Transaction[];
  openingBalanceInCents: number;
};

/** O lançamento que a pessoa pediu ao concluir. */
export type Posting = { transactionId: string; envelopeId: string | null };

/** Concluir uma tarefa que tem valor: o lançamento que ela gera e o efeito dele (BR-T03). */
export class TaskCompletionService {
  private readonly ledgerService: LedgerService;

  constructor(ledgerService: LedgerService) {
    this.ledgerService = ledgerService;
  }

  /**
   * A entrada muda o saldo em conta; o gasto, o que já foi gasto no envelope no mês. `null`: a
   * tarefa não tem valor ou já está feita, então não há o que perguntar.
   */
  previewOf(task: Task, context: CompletionContext, today: string): TaskCompletion | null {
    const { money } = task;
    if (money === null || task.stage === "done") return null;
    const { amountInCents, direction, envelopeId } = money;
    const common = {
      taskId: task.id,
      title: task.title,
      direction,
      amountInCents,
      envelopeIdFromTask: envelopeId,
    };

    if (direction === "income") {
      const nowInCents = this.ledgerService.accountBalanceInCents(
        context.transactions,
        context.openingBalanceInCents,
      );
      const balance = { nowInCents, afterInCents: nowInCents + amountInCents };
      return { ...common, balance, envelopes: [] };
    }

    const possible = context.envelopes.filter(
      (envelope) => envelopeId === null || envelope.id === envelopeId,
    );
    const envelopes = possible.map((envelope) => {
      const spentAfterInCents =
        this.ledgerService.spentInEnvelope(context.transactions, envelope.id, monthOf(today)) +
        amountInCents;
      return {
        id: envelope.id,
        name: envelope.name,
        budgetInCents: envelope.budgetInCents,
        spentAfterInCents,
        status: this.ledgerService.envelopeStatus(envelope, spentAfterInCents),
      };
    });
    return { ...common, balance: null, envelopes };
  }

  /** BR-F03: o lançamento tem a data de hoje e a descrição é o título da tarefa. */
  toTransaction(task: Task, posting: Posting, today: string): Transaction | null {
    const { money } = task;
    if (money === null || task.stage === "done") return null;
    const isExpense = money.direction === "expense";
    const envelopeId = isExpense ? (money.envelopeId ?? posting.envelopeId) : null;
    if (isExpense && envelopeId === null) {
      throw new ValidationError<TaskRefusal>("expense-needs-envelope");
    }
    return {
      id: posting.transactionId,
      kind: money.direction,
      description: task.title,
      amountInCents: money.amountInCents,
      date: today,
      envelopeId,
      goalId: null,
      taskId: task.id,
    };
  }
}
