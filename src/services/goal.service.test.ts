import { describe, expect, it } from "vitest";
import { handleError } from "../helpers/handle-error";
import { FixedClock } from "../infra/fixed-clock";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository";
import { InMemoryGoalRepository } from "../repositories/goal.repository";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository";
import type { Goal, NewGoalInput } from "../schemas/goal.schema";
import { TransactionService } from "../services/transaction.service";
import { GoalService } from "./goal.service";

const today = "2026-11-13";
const validInput: NewGoalInput = {
  id: "trip",
  title: "Viagem de julho",
  targetInCents: 500000,
  dueDate: "2027-06-30",
};
const dentist: Goal = {
  id: "dentist",
  title: "Dentista",
  targetInCents: 80000,
  initialSavedInCents: 0,
  dueDate: "2026-12-20",
};

function setup(seed: Goal[] = []) {
  const goals = new InMemoryGoalRepository(seed);
  const transactions = new InMemoryTransactionRepository();
  const clock = new FixedClock(today);
  const transactionService = new TransactionService(
    transactions,
    new InMemoryEnvelopeRepository(),
    clock,
  );
  const service = new GoalService(goals, transactionService, clock);
  return { goals, transactions, service };
}

async function reasonOfRejection(input: NewGoalInput): Promise<string | undefined> {
  const outcome = await handleError(() => setup().service.create(input));
  return outcome.ok ? undefined : outcome.reason;
}

describe("GoalService.create (BR-M01)", () => {
  it("grava a meta com o valor inicial em zero quando não é informado", async () => {
    const { goals, service } = setup();

    await service.create(validInput);

    expect(await goals.list()).toEqual([{ ...validInput, initialSavedInCents: 0 }]);
  });

  it("guarda o título sem os espaços das pontas", async () => {
    const goal = await setup().service.create({ ...validInput, title: "  Viagem  " });

    expect(goal.title).toBe("Viagem");
  });

  it("recusa título vazio ou só com espaços", async () => {
    expect(await reasonOfRejection({ ...validInput, title: "   " })).toBe("title-required");
  });

  it.each([0, -100, 10.5])("recusa valor-alvo %s", async (targetInCents) => {
    expect(await reasonOfRejection({ ...validInput, targetInCents })).toBe("invalid-target");
  });

  it("aceita valor inicial zero ou maior que o alvo, e recusa negativo", async () => {
    expect(await reasonOfRejection({ ...validInput, initialSavedInCents: 0 })).toBeUndefined();
    expect(await reasonOfRejection({ ...validInput, initialSavedInCents: 900000 })).toBeUndefined();
    expect(await reasonOfRejection({ ...validInput, initialSavedInCents: -1 })).toBe(
      "invalid-initial-saved",
    );
  });

  it("recusa prazo que não é uma data", async () => {
    expect(await reasonOfRejection({ ...validInput, dueDate: "30/06/2027" })).toBe(
      "invalid-due-date",
    );
  });

  it("aceita prazo hoje e recusa prazo no passado", async () => {
    expect(await reasonOfRejection({ ...validInput, dueDate: today })).toBeUndefined();
    expect(await reasonOfRejection({ ...validInput, dueDate: "2026-11-12" })).toBe(
      "due-date-in-past",
    );
  });
});

describe("GoalService.contribute (BR-M03)", () => {
  it("grava um lançamento de guardar, de hoje, ligado à meta", async () => {
    const { transactions, service } = setup([dentist]);

    await service.contribute({ goalId: "dentist", transactionId: "tx-1", amountInCents: 20000 });

    const [contribution] = await transactions.list();
    expect(contribution).toMatchObject({
      id: "tx-1",
      kind: "saving",
      amountInCents: 20000,
      date: today,
      description: "Aporte: Dentista",
      goalId: "dentist",
    });
  });

  it("recusa o aporte numa meta que não existe, sem gravar", async () => {
    const { transactions, service } = setup();

    const outcome = await handleError(() =>
      service.contribute({ goalId: "nope", transactionId: "tx-1", amountInCents: 20000 }),
    );

    expect(outcome).toEqual({ ok: false, reason: "goal-not-found" });
    expect(await transactions.list()).toEqual([]);
  });
});
