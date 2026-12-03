import { describe, expect, it } from "vitest";
import { Envelope } from "../domain/finance/envelope";
import { Transaction } from "../domain/finance/transaction";
import { Task } from "../domain/tasks/task";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import { createSqliteTasksRepository } from "./tasks";
import {
  createFakeTransactionsRepository,
  createSqliteTransactionsRepository,
  type TransactionsRepository,
} from "./transactions";

const clock = new FixedClock("2026-11-13");

const groceries = Envelope.fromRecord({
  id: "groceries",
  name: "Mercado",
  budgetInCents: 110000,
  isFixed: false,
});

const buyGroceries = Transaction.create({
  id: "tx-1",
  kind: "expense",
  amountInCents: 14160,
  date: "2026-11-12",
  description: "Mercado do bairro",
  envelopeId: "groceries",
});

const receiveSalary = Transaction.create({
  id: "tx-2",
  kind: "income",
  amountInCents: 620000,
  date: "2026-11-05",
  description: "Salário",
});

const adapters: Array<[string, () => Promise<TransactionsRepository>]> = [
  [
    "SQLite em memória",
    async () => {
      const database = await TestDatabase.create();
      return createSqliteTransactionsRepository(database, clock);
    },
  ],
  ["fake", async () => createFakeTransactionsRepository({ envelopes: [groceries] })],
];

describe.each(adapters)("TransactionsRepository (%s)", (_name, createAdapter) => {
  it("devolve o lançamento que foi gravado, igual", async () => {
    const repository = await createAdapter();

    await repository.saveTransaction(buyGroceries);
    await repository.saveTransaction(receiveSalary);

    const stored = await repository.listTransactions();
    expect(stored.map((transaction) => transaction.toRecord())).toEqual(
      expect.arrayContaining([buyGroceries.toRecord(), receiveSalary.toRecord()]),
    );
    expect(stored).toHaveLength(2);
  });

  it("grava de novo o mesmo lançamento sem duplicar", async () => {
    const repository = await createAdapter();
    await repository.saveTransaction(buyGroceries);

    await repository.saveTransaction(
      Transaction.create({ ...buyGroceries.toRecord(), description: "Mercado corrigido" }),
    );

    const stored = await repository.listTransactions();
    expect(stored.map((transaction) => transaction.description)).toEqual(["Mercado corrigido"]);
  });

  it("grava vários lançamentos de uma vez", async () => {
    const repository = await createAdapter();

    await repository.saveTransactions([buyGroceries, receiveSalary]);

    expect(
      (await repository.listTransactions()).map((transaction) => transaction.id).sort(),
    ).toEqual(["tx-1", "tx-2"]);
  });

  it("gravar uma lista vazia não faz nada", async () => {
    const repository = await createAdapter();

    await repository.saveTransactions([]);

    expect(await repository.listTransactions()).toEqual([]);
  });

  it("não lista o lançamento removido", async () => {
    const repository = await createAdapter();
    await repository.saveTransaction(buyGroceries);

    await repository.removeTransaction(buyGroceries.id);

    expect(await repository.listTransactions()).toEqual([]);
  });

  it("começa sem saldo inicial e guarda o que for informado", async () => {
    const repository = await createAdapter();
    expect(await repository.getOpeningBalanceInCents()).toBeNull();

    await repository.saveOpeningBalanceInCents(420000);
    await repository.saveOpeningBalanceInCents(500000);

    expect(await repository.getOpeningBalanceInCents()).toBe(500000);
  });

  it("aceita saldo inicial zero", async () => {
    const repository = await createAdapter();

    await repository.saveOpeningBalanceInCents(0);

    expect(await repository.getOpeningBalanceInCents()).toBe(0);
  });
});

const payElectricity = Task.create({ id: "task-1", title: "Pagar a luz" });
const electricityBill = Transaction.create({
  id: "tx-3",
  kind: "expense",
  amountInCents: 18740,
  date: "2026-11-13",
  description: "Pagar a luz",
  envelopeId: "groceries",
  taskId: "task-1",
});

describe("TransactionsRepository: lançamento que veio de uma tarefa", () => {
  it("fake: guarda o vínculo e remove só os lançamentos da tarefa", async () => {
    const repository = createFakeTransactionsRepository({ envelopes: [groceries] });
    await repository.saveTransaction(electricityBill);
    await repository.saveTransaction(buyGroceries);

    await repository.removeTransactionsOfTask("task-1");

    const stored = await repository.listTransactions();
    expect(stored.map((transaction) => transaction.id)).toEqual(["tx-1"]);
  });

  it("SQLite: guarda o vínculo e remove só os lançamentos da tarefa", async () => {
    const database = await TestDatabase.create();
    await createSqliteTasksRepository(database, clock).save(payElectricity);
    const repository = createSqliteTransactionsRepository(database, clock);
    await repository.saveTransaction(electricityBill);
    await repository.saveTransaction(buyGroceries);
    const storedBefore = await repository.listTransactions();
    expect(storedBefore.find((transaction) => transaction.id === "tx-3")?.taskId).toBe("task-1");

    await repository.removeTransactionsOfTask("task-1");

    const stored = await repository.listTransactions();
    expect(stored.map((transaction) => transaction.id)).toEqual(["tx-1"]);
  });
});

describe("TransactionsRepository (SQLite em memória): o que só o banco faz", () => {
  it("já traz os envelopes do app, na ordem, com Moradia fixo", async () => {
    const repository = createSqliteTransactionsRepository(await TestDatabase.create(), clock);

    const envelopes = await repository.listEnvelopes();

    expect(envelopes.map((envelope) => envelope.name)).toEqual([
      "Moradia",
      "Mercado",
      "Transporte",
      "Lazer",
      "Saúde",
      "Assinaturas",
      "Restaurantes",
    ]);
    expect(envelopes.filter((envelope) => envelope.isFixed).map((envelope) => envelope.id)).toEqual(
      ["housing"],
    );
  });

  it("marca a exclusão em vez de apagar a linha", async () => {
    const database = await TestDatabase.create();
    const repository = createSqliteTransactionsRepository(database, clock);
    await repository.saveTransaction(buyGroceries);

    await repository.removeTransaction(buyGroceries.id);

    const rows = await database.queryAll<{ deleted_at: string | null }>(
      "SELECT deleted_at FROM transactions",
    );
    expect(rows[0]?.deleted_at).not.toBeNull();
  });

  it("registra quando o lançamento foi gravado", async () => {
    const database = await TestDatabase.create();
    const repository = createSqliteTransactionsRepository(database, clock);

    await repository.saveTransaction(buyGroceries);

    const rows = await database.queryAll<{ updated_at: string }>(
      "SELECT updated_at FROM transactions",
    );
    expect(rows[0]?.updated_at).toBe(clock.now().toISOString());
  });

  it("recusa, em voz alta, uma linha que quebra a regra", async () => {
    const database = await TestDatabase.create();
    await database.run(
      `INSERT INTO transactions (id, kind, amount_in_cents, date, description, envelope_id, updated_at)
       VALUES ('bad', 'income', 100, '2026-11-13', '   ', NULL, 'agora')`,
    );
    const repository = createSqliteTransactionsRepository(database, clock);

    await expect(repository.listTransactions()).rejects.toThrow();
  });

  it("o banco recusa gasto sem envelope", async () => {
    const database = await TestDatabase.create();

    const insertExpenseWithoutEnvelope = database.run(
      `INSERT INTO transactions (id, kind, amount_in_cents, date, description, envelope_id, updated_at)
       VALUES ('bad', 'expense', 100, '2026-11-13', 'Sem envelope', NULL, 'agora')`,
    );

    await expect(insertExpenseWithoutEnvelope).rejects.toThrow();
  });
});

describe("TransactionsRepository no SQLite: gravar vários", () => {
  it("se um falhar, nenhum é gravado", async () => {
    const database = await TestDatabase.create();
    await database.runScript(
      "CREATE TRIGGER refuse_second BEFORE INSERT ON transactions WHEN NEW.id = 'tx-2' " +
        "BEGIN SELECT RAISE(ABORT, 'recusado'); END",
    );
    const repository = createSqliteTransactionsRepository(database, clock);

    await expect(repository.saveTransactions([buyGroceries, receiveSalary])).rejects.toThrow(
      "recusado",
    );

    expect(await repository.listTransactions()).toEqual([]);
  });
});
