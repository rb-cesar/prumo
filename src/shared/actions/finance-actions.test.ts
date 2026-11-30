import { describe, expect, it } from "vitest";
import { Envelope } from "../../domain/finance/envelope";
import { createFixedClock } from "../../infra/clock";
import {
  createFakeTransactionsRepository,
  type TransactionsRepository,
} from "../../repositories/transactions";
import { type CreateExpense, createFinanceActions, financeActionNames } from "./finance-actions";

const today = "2026-11-13";
const groceries = Envelope.fromRecord({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

const buyIceCream: CreateExpense["parameters"] = {
  id: "tx-1",
  amountInCents: 1500,
  description: "Sorvete",
  envelopeId: "groceries",
};

function setUp(
  transactions: TransactionsRepository = createFakeTransactionsRepository({
    envelopes: [groceries],
  }),
) {
  const actions = createFinanceActions({ transactions, clock: createFixedClock(today) });
  return { actions, transactions };
}

describe("createExpense", () => {
  it("grava o gasto com a data de hoje e devolve o id do lançamento", async () => {
    const { actions, transactions } = setUp();

    const result = await actions.run("createExpense", buyIceCream);

    expect(result).toEqual({ ok: true, output: { transactionId: "tx-1" } });
    expect((await transactions.listTransactions()).map((item) => item.toRecord())).toEqual([
      {
        id: "tx-1",
        kind: "expense",
        amountInCents: 1500,
        date: today,
        description: "Sorvete",
        envelopeId: "groceries",
        taskId: null,
        goalId: null,
      },
    ]);
  });

  it.each([
    ["sem descrição", { description: "  " }, "description-required"],
    ["com valor zero", { amountInCents: 0 }, "invalid-amount"],
    ["com valor quebrado em centavos", { amountInCents: 10.5 }, "invalid-amount"],
    ["sem envelope", { envelopeId: null }, "expense-needs-envelope"],
    ["com envelope que não existe", { envelopeId: "viagens" }, "envelope-not-found"],
  ] as const)("recusa o gasto %s e não grava nada", async (_name, change, reason) => {
    const { actions, transactions } = setUp();

    const result = await actions.run("createExpense", { ...buyIceCream, ...change });

    expect(result).toEqual({ ok: false, reason });
    expect(await transactions.listTransactions()).toEqual([]);
  });

  it("o mesmo pedido repetido deixa um gasto só", async () => {
    const { actions, transactions } = setUp();

    await actions.run("createExpense", buyIceCream);
    await actions.run("createExpense", buyIceCream);

    expect(await transactions.listTransactions()).toHaveLength(1);
  });

  it("falha do banco não vira resultado: o erro continua sendo lançado", async () => {
    const transactions: TransactionsRepository = {
      ...createFakeTransactionsRepository({ envelopes: [groceries] }),
      saveTransactions: async () => {
        throw new Error("banco indisponível");
      },
    };
    const { actions } = setUp(transactions);

    await expect(actions.run("createExpense", buyIceCream)).rejects.toThrow("banco indisponível");
  });
});

describe("createExpenses", () => {
  const goToTheMovies = { ...buyIceCream, id: "tx-2", description: "Cinema" };

  it("grava todos os gastos pedidos", async () => {
    const { actions, transactions } = setUp();

    const result = await actions.run("createExpenses", { expenses: [buyIceCream, goToTheMovies] });

    expect(result).toEqual({ ok: true, output: { transactionIds: ["tx-1", "tx-2"] } });
    expect(await transactions.listTransactions()).toHaveLength(2);
  });

  it.each([
    ["um deles não tem descrição", { description: " " }, "description-required"],
    ["o envelope de um deles não existe", { envelopeId: "viagens" }, "envelope-not-found"],
  ] as const)("não grava nenhum quando %s", async (_name, change, reason) => {
    const { actions, transactions } = setUp();

    const result = await actions.run("createExpenses", {
      expenses: [buyIceCream, { ...goToTheMovies, ...change }],
    });

    expect(result).toEqual({ ok: false, reason });
    expect(await transactions.listTransactions()).toEqual([]);
  });
});

describe("grupo de finanças", () => {
  it("tem um executor cadastrado para cada action do grupo", () => {
    const { actions } = setUp();

    const withoutHandler = financeActionNames.filter((name) => !actions.has(name));

    expect(financeActionNames).not.toEqual([]);
    expect(withoutHandler).toEqual([]);
  });
});
