/** O grupo de actions de finanças: o mapa de tipos, os executores e o cadastro. */

import {
  FinanceRuleViolation,
  type FinanceRuleViolationReason,
} from "../../domain/finance/finance-rule-violation";
import { Transaction } from "../../domain/finance/transaction";
import type { Clock } from "../../infra/clock";
import type { TransactionsRepository } from "../../repositories/transactions";
import { ActionGroup, type ActionHandler } from "../action-group";

export type CreateExpense = {
  parameters: {
    /** Quem pede escolhe o id: repetir o pedido grava o mesmo registro, não outro. */
    id: string;
    amountInCents: number;
    description: string;
    envelopeId: string | null;
  };
  output: { transactionId: string };
  reason: FinanceRuleViolationReason | "envelope-not-found";
};

/** Vários gastos confirmados de uma vez: todos são gravados, ou nenhum (chat.md, BR-C02). */
export type CreateExpenses = {
  parameters: { expenses: CreateExpense["parameters"][] };
  output: { transactionIds: string[] };
  reason: CreateExpense["reason"];
};

export type FinanceActionMap = {
  createExpense: CreateExpense;
  createExpenses: CreateExpenses;
};

/** O compilador obriga a lista a ter todos os nomes do mapa; o teste confere o cadastro de cada um. */
const everyFinanceAction: Record<keyof FinanceActionMap, true> = {
  createExpense: true,
  createExpenses: true,
};
export const financeActionNames = Object.keys(everyFinanceAction) as (keyof FinanceActionMap)[];

export type FinanceActionDeps = { transactions: TransactionsRepository; clock: Clock };

type BuiltExpenses =
  | { ok: true; expenses: Transaction[] }
  | { ok: false; reason: CreateExpense["reason"] };

/** O grupo já sai com todas as actions cadastradas. */
export class FinanceActions extends ActionGroup<FinanceActionMap> {
  private readonly deps: FinanceActionDeps;

  constructor(deps: FinanceActionDeps) {
    super();
    this.deps = deps;
    this.register("createExpense", (parameters) => this.createExpense(parameters));
    this.register("createExpenses", (parameters) => this.createExpenses(parameters));
  }

  /** Registra um gasto. Falha de banco não vira resultado: é lançada. */
  private async createExpense(
    request: CreateExpense["parameters"],
  ): ReturnType<ActionHandler<CreateExpense>> {
    const built = await this.buildExpenses([request]);
    if (!built.ok) return built;
    await this.deps.transactions.saveTransactions(built.expenses);
    return { ok: true, output: { transactionId: request.id } };
  }

  private async createExpenses({
    expenses: requests,
  }: CreateExpenses["parameters"]): ReturnType<ActionHandler<CreateExpenses>> {
    const built = await this.buildExpenses(requests);
    if (!built.ok) return built;
    await this.deps.transactions.saveTransactions(built.expenses);
    return { ok: true, output: { transactionIds: built.expenses.map((expense) => expense.id) } };
  }

  /** Monta os gastos com a data de hoje (BR-F03) e confere todos antes de qualquer gravação. */
  private async buildExpenses(
    requests: readonly CreateExpense["parameters"][],
  ): Promise<BuiltExpenses> {
    const { transactions, clock } = this.deps;
    let expenses: Transaction[];
    try {
      expenses = requests.map((request) =>
        Transaction.create({ ...request, kind: "expense", date: clock.today() }),
      );
    } catch (error) {
      if (error instanceof FinanceRuleViolation) return { ok: false, reason: error.reason };
      throw error;
    }

    const envelopes = await transactions.listEnvelopes();
    const existingEnvelopeIds = new Set(envelopes.map((envelope) => envelope.id));
    const everyEnvelopeExists = expenses.every(
      (expense) => expense.envelopeId !== null && existingEnvelopeIds.has(expense.envelopeId),
    );
    if (!everyEnvelopeExists) return { ok: false, reason: "envelope-not-found" };

    return { ok: true, expenses };
  }
}
