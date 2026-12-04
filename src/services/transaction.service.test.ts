import { describe, expect, it } from "vitest";
import { handleError } from "../helpers/handle-error";
import { FixedClock } from "../infra/fixed-clock";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository";
import {
  InMemoryTransactionRepository,
  type TransactionRepository,
} from "../repositories/transaction.repository";
import type { Envelope } from "../schemas/envelope.schema";
import { transactionCatalog } from "../schemas/transaction-catalog.schema";
import { type ExpenseRequest, TransactionService } from "./transaction.service";

const today = "2026-11-13";
const groceries: Envelope = {
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
};

const buyIceCream: ExpenseRequest = {
  id: "tx-1",
  amountInCents: 1500,
  description: "Sorvete",
  envelopeId: "groceries",
};

function setUp(transactions: TransactionRepository = new InMemoryTransactionRepository()) {
  const service = new TransactionService(
    transactions,
    new InMemoryEnvelopeRepository([groceries]),
    new FixedClock(today),
  );
  return { service, transactions };
}

describe("TransactionService.createExpense", () => {
  it("grava o gasto com a data de hoje e devolve o lançamento", async () => {
    const { service, transactions } = setUp();

    const expense = await service.createExpense(buyIceCream);

    expect(expense).toEqual({
      ...buyIceCream,
      kind: "expense",
      date: today,
      taskId: null,
      goalId: null,
    });
    expect(await transactions.list()).toEqual([expense]);
  });

  it.each([
    ["sem descrição", { description: "  " }, "description-required"],
    ["com valor zero", { amountInCents: 0 }, "invalid-amount"],
    ["com valor quebrado em centavos", { amountInCents: 10.5 }, "invalid-amount"],
    ["sem envelope", { envelopeId: null }, "expense-needs-envelope"],
    ["com envelope que não existe", { envelopeId: "viagens" }, "envelope-not-found"],
  ] as const)("recusa o gasto %s e não grava nada", async (_name, change, reason) => {
    const { service, transactions } = setUp();

    const outcome = await handleError(() => service.createExpense({ ...buyIceCream, ...change }));

    expect(outcome).toEqual({ ok: false, reason });
    expect(await transactions.list()).toEqual([]);
  });

  it("o mesmo pedido repetido deixa um gasto só", async () => {
    const { service, transactions } = setUp();

    await service.createExpense(buyIceCream);
    await service.createExpense(buyIceCream);

    expect(await transactions.list()).toHaveLength(1);
  });

  it("falha do banco não vira recusa: o erro continua sendo lançado", async () => {
    const transactions = new InMemoryTransactionRepository();
    transactions.saveAll = async () => {
      throw new Error("banco indisponível");
    };
    const { service } = setUp(transactions);

    await expect(handleError(() => service.createExpense(buyIceCream))).rejects.toThrow(
      "banco indisponível",
    );
  });
});

describe("TransactionService.createExpenses", () => {
  const goToTheMovies = { ...buyIceCream, id: "tx-2", description: "Cinema" };

  it("grava todos os gastos pedidos", async () => {
    const { service, transactions } = setUp();

    const expenses = await service.createExpenses([buyIceCream, goToTheMovies]);

    expect(expenses.map((expense) => expense.id)).toEqual(["tx-1", "tx-2"]);
    expect(await transactions.list()).toHaveLength(2);
  });

  it.each([
    ["um deles não tem descrição", { description: " " }, "description-required"],
    ["o envelope de um deles não existe", { envelopeId: "viagens" }, "envelope-not-found"],
  ] as const)("não grava nenhum quando %s", async (_name, change, reason) => {
    const { service, transactions } = setUp();

    const outcome = await handleError(() =>
      service.createExpenses([buyIceCream, { ...goToTheMovies, ...change }]),
    );

    expect(outcome).toEqual({ ok: false, reason });
    expect(await transactions.list()).toEqual([]);
  });
});

describe("TransactionService.createIncome", () => {
  it("grava a entrada de hoje, sem envelope", async () => {
    const { service, transactions } = setUp();

    await service.createIncome({ id: "tx-9", amountInCents: 620000, description: "Salário" });

    expect(await transactions.list()).toMatchObject([
      { id: "tx-9", kind: "income", date: today, envelopeId: null },
    ]);
  });
});

describe("TransactionService e o catálogo", () => {
  it("cada entrada do catálogo de finanças é um método do service", () => {
    const { service } = setUp();

    expect(transactionCatalog.filter((entry) => typeof service[entry.name] !== "function")).toEqual(
      [],
    );
  });
});
