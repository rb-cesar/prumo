import { describe, expect, it } from "vitest";
import { handleError } from "../helpers/handle-error";
import { parseWith } from "./_schema.base";
import { type NewTransactionInput, newTransactionSchema } from "./transaction.schema";

const buyGroceries: NewTransactionInput = {
  id: "tx-1",
  kind: "expense",
  amountInCents: 14160,
  date: "2026-11-12",
  description: "Mercado do bairro",
  envelopeId: "groceries",
};

function create(input: NewTransactionInput) {
  return parseWith(newTransactionSchema, input);
}

async function reasonOfRejection(input: NewTransactionInput): Promise<string | undefined> {
  const outcome = await handleError(async () => create(input));
  return outcome.ok ? undefined : outcome.reason;
}

describe("lançamento: criação (BR-F03)", () => {
  it("cria um gasto com envelope", () => {
    expect(create(buyGroceries)).toEqual({ ...buyGroceries, taskId: null, goalId: null });
  });

  it("guarda de qual meta o aporte é", () => {
    const transaction = create({
      id: "tx-9",
      kind: "saving",
      amountInCents: 10000,
      date: "2026-11-12",
      description: "Aporte: Viagem",
      goalId: "trip",
    });

    expect(transaction.goalId).toBe("trip");
  });

  it.each(["expense", "income"] as const)("recusa meta em %s", async (kind) => {
    const reason = await reasonOfRejection({
      ...buyGroceries,
      kind,
      envelopeId: kind === "expense" ? "groceries" : null,
      goalId: "trip",
    });

    expect(reason).toBe("goal-only-for-saving");
  });

  it("guarda de qual tarefa o lançamento veio", () => {
    expect(create({ ...buyGroceries, taskId: "task-1" }).taskId).toBe("task-1");
  });

  it("cria uma entrada sem envelope", () => {
    const transaction = create({
      id: "tx-2",
      kind: "income",
      amountInCents: 620000,
      date: "2026-11-05",
      description: "Salário",
    });

    expect(transaction.envelopeId).toBeNull();
  });

  it("cria um aporte sem envelope", () => {
    const transaction = create({
      id: "tx-3",
      kind: "saving",
      amountInCents: 60000,
      date: "2026-11-06",
      description: "Aporte: Reserva",
    });

    expect(transaction.kind).toBe("saving");
  });

  it("guarda a descrição sem espaços nas pontas", () => {
    expect(create({ ...buyGroceries, description: "  Padaria " }).description).toBe("Padaria");
  });

  it("recusa lançamento sem descrição", async () => {
    expect(await reasonOfRejection({ ...buyGroceries, description: "  " })).toBe(
      "description-required",
    );
  });

  it.each([0, -1, 12.5])("recusa o valor %s", async (amountInCents) => {
    expect(await reasonOfRejection({ ...buyGroceries, amountInCents })).toBe("invalid-amount");
  });

  it("recusa data que não existe", async () => {
    expect(await reasonOfRejection({ ...buyGroceries, date: "2026-02-30" })).toBe("invalid-date");
  });

  it("recusa gasto sem envelope", async () => {
    expect(await reasonOfRejection({ ...buyGroceries, envelopeId: null })).toBe(
      "expense-needs-envelope",
    );
  });

  it.each(["income", "saving"] as const)("recusa envelope em %s", async (kind) => {
    expect(await reasonOfRejection({ ...buyGroceries, kind })).toBe("envelope-only-for-expense");
  });
});
