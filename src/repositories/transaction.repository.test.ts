import { describe, expect, it } from "vitest";
import { TestDatabase } from "../infra/database/test-database";
import { FixedClock } from "../infra/fixed-clock";
import { newTaskSchema } from "../schemas/task.schema";
import { newTransactionSchema } from "../schemas/transaction.schema";
import { SqliteTaskRepository } from "./task.repository";
import {
  InMemoryTransactionRepository,
  SqliteTransactionRepository,
  type TransactionRepository,
} from "./transaction.repository";

const clock = new FixedClock("2026-11-13");

const buyGroceries = newTransactionSchema.parse({
  id: "tx-1",
  kind: "expense",
  amountInCents: 14160,
  date: "2026-11-12",
  description: "Mercado do bairro",
  envelopeId: "groceries",
});

const receiveSalary = newTransactionSchema.parse({
  id: "tx-2",
  kind: "income",
  amountInCents: 620000,
  date: "2026-11-05",
  description: "Salário",
});

async function sqliteRepository() {
  return new SqliteTransactionRepository(await TestDatabase.create(), clock);
}

const adapters: Array<[string, () => Promise<TransactionRepository>]> = [
  ["SQLite em memória", sqliteRepository],
  ["memória", async () => new InMemoryTransactionRepository()],
];

describe.each(adapters)("TransactionRepository (%s)", (_name, createAdapter) => {
  it("devolve o lançamento que foi gravado, igual", async () => {
    const repository = await createAdapter();

    await repository.save(buyGroceries);
    await repository.save(receiveSalary);

    const stored = await repository.list();
    expect(stored).toEqual(expect.arrayContaining([buyGroceries, receiveSalary]));
    expect(stored).toHaveLength(2);
  });

  it("grava de novo o mesmo lançamento sem duplicar", async () => {
    const repository = await createAdapter();
    await repository.save(buyGroceries);

    await repository.save({ ...buyGroceries, description: "Mercado corrigido" });

    const stored = await repository.list();
    expect(stored.map((transaction) => transaction.description)).toEqual(["Mercado corrigido"]);
  });

  it("grava vários lançamentos de uma vez", async () => {
    const repository = await createAdapter();

    await repository.saveAll([buyGroceries, receiveSalary]);

    expect((await repository.list()).map((transaction) => transaction.id).sort()).toEqual([
      "tx-1",
      "tx-2",
    ]);
  });

  it("gravar uma lista vazia não faz nada", async () => {
    const repository = await createAdapter();

    await repository.saveAll([]);

    expect(await repository.list()).toEqual([]);
  });

  it("não lista o lançamento removido", async () => {
    const repository = await createAdapter();
    await repository.save(buyGroceries);

    await repository.remove(buyGroceries.id);

    expect(await repository.list()).toEqual([]);
  });
});

const payElectricity = newTaskSchema.parse({ id: "task-1", title: "Pagar a luz" });
const electricityBill = newTransactionSchema.parse({
  id: "tx-3",
  kind: "expense",
  amountInCents: 18740,
  date: "2026-11-13",
  description: "Pagar a luz",
  envelopeId: "groceries",
  taskId: "task-1",
});

describe("TransactionRepository: lançamento que veio de uma tarefa", () => {
  it("memória: guarda o vínculo e remove só os lançamentos da tarefa", async () => {
    const repository = new InMemoryTransactionRepository([electricityBill, buyGroceries]);

    await repository.removeOfTask("task-1");

    expect((await repository.list()).map((transaction) => transaction.id)).toEqual(["tx-1"]);
  });

  it("SQLite: guarda o vínculo e remove só os lançamentos da tarefa", async () => {
    const database = await TestDatabase.create();
    await new SqliteTaskRepository(database, clock).save(payElectricity);
    const repository = new SqliteTransactionRepository(database, clock);
    await repository.save(electricityBill);
    await repository.save(buyGroceries);
    const storedBefore = await repository.list();
    expect(storedBefore.find((transaction) => transaction.id === "tx-3")?.taskId).toBe("task-1");

    await repository.removeOfTask("task-1");

    expect((await repository.list()).map((transaction) => transaction.id)).toEqual(["tx-1"]);
  });
});

describe("TransactionRepository (SQLite em memória): o que só o banco faz", () => {
  it("marca a exclusão em vez de apagar a linha", async () => {
    const database = await TestDatabase.create();
    const repository = new SqliteTransactionRepository(database, clock);
    await repository.save(buyGroceries);

    await repository.remove(buyGroceries.id);

    const rows = await database.queryAll<{ deleted_at: string | null }>(
      "SELECT deleted_at FROM transactions",
    );
    expect(rows[0]?.deleted_at).not.toBeNull();
  });

  it("registra quando o lançamento foi gravado", async () => {
    const database = await TestDatabase.create();
    const repository = new SqliteTransactionRepository(database, clock);

    await repository.save(buyGroceries);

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
    const repository = new SqliteTransactionRepository(database, clock);

    await expect(repository.list()).rejects.toThrow();
  });

  it("o banco recusa gasto sem envelope", async () => {
    const database = await TestDatabase.create();

    const insertExpenseWithoutEnvelope = database.run(
      `INSERT INTO transactions (id, kind, amount_in_cents, date, description, envelope_id, updated_at)
       VALUES ('bad', 'expense', 100, '2026-11-13', 'Sem envelope', NULL, 'agora')`,
    );

    await expect(insertExpenseWithoutEnvelope).rejects.toThrow();
  });

  it("ao gravar vários, se um falhar, nenhum é gravado", async () => {
    const database = await TestDatabase.create();
    await database.runScript(
      "CREATE TRIGGER refuse_second BEFORE INSERT ON transactions WHEN NEW.id = 'tx-2' " +
        "BEGIN SELECT RAISE(ABORT, 'recusado'); END",
    );
    const repository = new SqliteTransactionRepository(database, clock);

    await expect(repository.saveAll([buyGroceries, receiveSalary])).rejects.toThrow("recusado");

    expect(await repository.list()).toEqual([]);
  });
});
