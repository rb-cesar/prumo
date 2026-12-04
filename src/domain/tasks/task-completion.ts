import { monthOf } from "../../helpers/iso-date";
import { parseWith } from "../../schemas/_schema.base";
import type { Envelope } from "../../schemas/envelope.schema";
import { newTransactionSchema, type Transaction } from "../../schemas/transaction.schema";
import { LedgerService } from "../../services/ledger.service";
import type { Task, TaskMoney } from "./task";

const ledgerService = new LedgerService();

/** O efeito que o lançamento teria, para a pessoa ver antes de decidir. */
export type CompletionEffect =
  | { kind: "income"; balanceNowInCents: number; balanceAfterInCents: number }
  | { kind: "expense"; envelope: Envelope; spentAfterInCents: number };

/** Onde estão as contas do financeiro, para calcular o efeito de lançar. */
export type CompletionContext = {
  envelopes: readonly Envelope[];
  transactions: readonly Transaction[];
  openingBalanceInCents: number;
};

/**
 * Concluir uma tarefa que tem valor: o lançamento que ela gera e o efeito dele (doc de regras de
 * tarefas, BR-T03). Só existe para tarefa com valor. Imutável.
 */
export class TaskCompletion {
  private readonly task: Task;
  private readonly money: TaskMoney;

  private constructor(task: Task, money: TaskMoney) {
    this.task = task;
    this.money = money;
  }

  /** `null` se a tarefa não tem valor: concluir é só mudar a etapa. */
  static of(task: Task): TaskCompletion | null {
    return task.money === null ? null : new TaskCompletion(task, task.money);
  }

  get isIncome(): boolean {
    return this.money.direction === "income";
  }

  get title(): string {
    return this.task.title;
  }

  get amountInCents(): number {
    return this.money.amountInCents;
  }

  /** Só o valor a pagar precisa de envelope, e a tarefa pode ainda não ter um. */
  get envelopeIdFromTask(): string | null {
    return this.money.envelopeId;
  }

  /** BR-F03: o lançamento tem a data de hoje e a descrição é o título da tarefa. */
  toTransaction(input: { id: string; today: string; envelopeId: string | null }): Transaction {
    return parseWith(newTransactionSchema, {
      id: input.id,
      kind: this.money.direction,
      amountInCents: this.money.amountInCents,
      date: input.today,
      description: this.task.title,
      envelopeId: this.isIncome ? null : (this.money.envelopeId ?? input.envelopeId),
      taskId: this.task.id,
    });
  }

  /**
   * A receita muda o saldo em conta; o gasto, o que já foi gasto no envelope no mês. `null` quando é
   * gasto e ainda não há envelope.
   */
  effectOn(
    context: CompletionContext,
    envelopeId: string | null,
    today: string,
  ): CompletionEffect | null {
    const { amountInCents } = this.money;
    if (this.isIncome) {
      const balanceNowInCents = ledgerService.accountBalanceInCents(
        context.transactions,
        context.openingBalanceInCents,
      );
      return {
        kind: "income",
        balanceNowInCents,
        balanceAfterInCents: balanceNowInCents + amountInCents,
      };
    }

    const envelope = context.envelopes.find(
      (candidate) => candidate.id === (this.money.envelopeId ?? envelopeId),
    );
    if (envelope === undefined) return null;
    const spentAfterInCents =
      ledgerService.spentInEnvelope(context.transactions, envelope.id, monthOf(today)) +
      amountInCents;
    return { kind: "expense", envelope, spentAfterInCents };
  }
}
