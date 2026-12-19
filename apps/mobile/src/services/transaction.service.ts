import { NotFoundError } from "../helpers/application-error";
import type { Clock } from "../infra/clock";
import { SystemClock } from "../infra/system-clock";
import {
  type EnvelopeRepository,
  SqliteEnvelopeRepository,
} from "../repositories/envelope.repository";
import {
  SqliteTransactionRepository,
  type TransactionRepository,
} from "../repositories/transaction.repository";
import { newTransactionSchema, type Transaction } from "../schemas/transaction.schema";
import { ServiceBase } from "./_service.base";

/** Um gasto pedido. Quem pede escolhe o id: repetir o pedido grava o mesmo registro, não outro. */
export type ExpenseRequest = {
  id: string;
  amountInCents: number;
  description: string;
  envelopeId: string | null;
};

export type IncomeRequest = Omit<ExpenseRequest, "envelopeId">;

/** Um aporte: sai do saldo e fica ligado à meta. */
export type SavingRequest = IncomeRequest & { goalId: string };

/** Os lançamentos guardados e o que se faz com eles. É o único caminho para gravar um. */
export class TransactionService extends ServiceBase {
  private readonly transactionRepository: TransactionRepository;
  private readonly envelopeRepository: EnvelopeRepository;
  private readonly clock: Clock;

  constructor(
    transactionRepository: TransactionRepository = new SqliteTransactionRepository(),
    envelopeRepository: EnvelopeRepository = new SqliteEnvelopeRepository(),
    clock: Clock = new SystemClock(),
  ) {
    super();
    this.transactionRepository = transactionRepository;
    this.envelopeRepository = envelopeRepository;
    this.clock = clock;
  }

  list(): Promise<Transaction[]> {
    return this.transactionRepository.list();
  }

  async createExpense(request: ExpenseRequest): Promise<Transaction> {
    const [expense] = await this.createExpenses([request]);
    return expense as Transaction;
  }

  /** Vários gastos confirmados de uma vez: todos são gravados, ou nenhum (chat.md, BR-C02). */
  async createExpenses(requests: readonly ExpenseRequest[]): Promise<Transaction[]> {
    // Confere todos antes de qualquer gravação.
    const expenses = requests.map((request) => this.ofToday({ ...request, kind: "expense" }));
    await this.requireEnvelopesOf(expenses);
    await this.transactionRepository.saveAll(expenses);
    return expenses;
  }

  async createIncome(request: IncomeRequest): Promise<Transaction> {
    return this.saved(this.ofToday({ ...request, kind: "income" }));
  }

  async createSaving(request: SavingRequest): Promise<Transaction> {
    return this.saved(this.ofToday({ ...request, kind: "saving" }));
  }

  /** Grava um lançamento já montado, como o que uma tarefa concluída gera. */
  async record(transaction: Transaction): Promise<void> {
    await this.transactionRepository.save(transaction);
  }

  remove(transactionId: string): Promise<void> {
    return this.transactionRepository.remove(transactionId);
  }

  /** Ao reabrir uma tarefa, sai o lançamento que ela gerou. */
  removeOfTask(taskId: string): Promise<void> {
    return this.transactionRepository.removeOfTask(taskId);
  }

  /** BR-F03: o lançamento tem a data de hoje. */
  private ofToday(
    request: IncomeRequest & {
      kind: Transaction["kind"];
      envelopeId?: string | null;
      goalId?: string;
    },
  ): Transaction {
    return this.parse(newTransactionSchema, { ...request, date: this.clock.today() });
  }

  private async saved(transaction: Transaction): Promise<Transaction> {
    await this.transactionRepository.save(transaction);
    return transaction;
  }

  private async requireEnvelopesOf(expenses: readonly Transaction[]): Promise<void> {
    const envelopes = await this.envelopeRepository.list();
    const existingIds = new Set(envelopes.map((envelope) => envelope.id));
    const everyEnvelopeExists = expenses.every(
      (expense) => expense.envelopeId !== null && existingIds.has(expense.envelopeId),
    );
    if (!everyEnvelopeExists) throw new NotFoundError("envelope-not-found");
  }
}
