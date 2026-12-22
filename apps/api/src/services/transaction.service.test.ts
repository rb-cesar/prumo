import { describe, expect, it } from "vitest";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository.ts";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository.ts";
import { groceries } from "../tests/finances.ts";
import { FixedClock } from "../tests/fixed-clock.ts";
import { today } from "../tests/goals.ts";
import { TransactionService } from "./transaction.service.ts";

const iceCream = {
  id: "c1a7a8f4-6f0b-4b7e-8a51-2f3f0c9d4e33",
  kind: "expense",
  description: "Sorvete",
  amountInCents: 1500,
  envelopeId: groceries.id,
} as const;

function setUp() {
  const transactions = new InMemoryTransactionRepository();
  const envelopes = new InMemoryEnvelopeRepository([groceries]);
  const service = new TransactionService(transactions, envelopes, new FixedClock(today));
  return { service, transactions };
}

describe("TransactionService.create (BR-F03)", () => {
  it("grava o gasto com a data de hoje; o mesmo pedido de novo não cria outro", async () => {
    const { service, transactions } = setUp();
    await service.create(iceCream);
    await service.create(iceCream);
    expect(await transactions.list()).toEqual([
      { ...iceCream, date: today, goalId: null, taskId: null },
    ]);
  });

  it("grava a entrada sem envelope", async () => {
    const { service, transactions } = setUp();
    const { id } = iceCream;
    await service.create({ id, kind: "income", description: "Salário", amountInCents: 620000 });
    expect(await transactions.list()).toMatchObject([{ kind: "income", envelopeId: null }]);
  });

  it("recusa um envelope que não existe, sem gravar", async () => {
    const { service, transactions } = setUp();
    await expect(service.create({ ...iceCream, envelopeId: "viagens" })).rejects.toMatchObject({
      reason: "envelope-not-found",
    });
    expect(await transactions.list()).toEqual([]);
  });
});
