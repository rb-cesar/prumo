import { monthOf } from "@prumo/shared/helpers/iso-date";
import type { Envelope } from "../schemas/envelope.schema";
import type { MoneyDirection, Task } from "../schemas/task.schema";
import { newTransactionSchema, type Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";
import { type EnvelopeStatus, LedgerService } from "./ledger.service";

/** O que concluir uma tarefa com valor pode lançar no financeiro. Só existe para tarefa com valor. */
export type TaskCompletion = Readonly<{
  taskId: string;
  title: string;
  direction: MoneyDirection;
  isIncome: boolean;
  amountInCents: number;
  /** Só o valor a pagar precisa de envelope, e a tarefa pode ainda não ter um. */
  envelopeIdFromTask: string | null;
}>;

/** O efeito que o lançamento teria, para a pessoa ver antes de decidir. */
export type CompletionEffect =
  | { kind: "income"; balanceNowInCents: number; balanceAfterInCents: number }
  | { kind: "expense"; envelope: Envelope; spentAfterInCents: number; status: EnvelopeStatus };

/** Onde estão as contas do financeiro, para calcular o efeito de lançar. */
export type CompletionContext = {
  envelopes: readonly Envelope[];
  transactions: readonly Transaction[];
  openingBalanceInCents: number;
};

/**
 * Concluir uma tarefa que tem valor: o lançamento que ela gera e o efeito dele (doc de regras de
 * tarefas, BR-T03).
 */
export class TaskCompletionService extends ServiceBase {
  private readonly ledgerService: LedgerService;

  constructor(ledgerService = new LedgerService()) {
    super();
    this.ledgerService = ledgerService;
  }

  /** `null` se a tarefa não tem valor: concluir é só mudar a etapa. */
  of(task: Task): TaskCompletion | null {
    const { money } = task;
    if (money === null) return null;
    return {
      taskId: task.id,
      title: task.title,
      direction: money.direction,
      isIncome: money.direction === "income",
      amountInCents: money.amountInCents,
      envelopeIdFromTask: money.envelopeId,
    };
  }

  /** BR-F03: o lançamento tem a data de hoje e a descrição é o título da tarefa. */
  toTransaction(
    completion: TaskCompletion,
    input: { id: string; today: string; envelopeId: string | null },
  ): Transaction {
    return this.parse(newTransactionSchema, {
      id: input.id,
      kind: completion.direction,
      amountInCents: completion.amountInCents,
      date: input.today,
      description: completion.title,
      envelopeId: completion.isIncome ? null : (completion.envelopeIdFromTask ?? input.envelopeId),
      taskId: completion.taskId,
    });
  }

  /**
   * A receita muda o saldo em conta; o gasto, o que já foi gasto no envelope no mês. `null` quando é
   * gasto e ainda não há envelope.
   */
  effectOn(
    completion: TaskCompletion,
    context: CompletionContext,
    envelopeId: string | null,
    today: string,
  ): CompletionEffect | null {
    const { amountInCents } = completion;
    if (completion.isIncome) {
      const balanceNowInCents = this.ledgerService.accountBalanceInCents(
        context.transactions,
        context.openingBalanceInCents,
      );
      return {
        kind: "income",
        balanceNowInCents,
        balanceAfterInCents: balanceNowInCents + amountInCents,
      };
    }

    const wantedEnvelopeId = completion.envelopeIdFromTask ?? envelopeId;
    const envelope = context.envelopes.find((candidate) => candidate.id === wantedEnvelopeId);
    if (envelope === undefined) return null;
    const spentAfterInCents =
      this.ledgerService.spentInEnvelope(context.transactions, envelope.id, monthOf(today)) +
      amountInCents;
    const status = this.ledgerService.envelopeStatus(envelope, spentAfterInCents);
    return { kind: "expense", envelope, spentAfterInCents, status };
  }
}
