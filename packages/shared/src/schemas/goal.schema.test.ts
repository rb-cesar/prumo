import { describe, expect, it } from "vitest";
import { contributeToGoalRequestSchema, goalAddressSchema, goalSchema } from "./goal.schema.ts";

const request = {
  id: "0b7d6f0e-5c52-4a39-9d4f-0d7b3a1f2c11",
  title: "Viagem de julho",
  targetInCents: 500000,
  initialSavedInCents: 0,
  dueDate: "2027-06-30",
};

const reasonOf = (input: object) =>
  goalSchema.safeParse({ ...request, ...input }).error?.issues[0]?.message;

describe("goalSchema (BR-M01)", () => {
  it("o título sai sem os espaços das pontas", () => {
    expect(goalSchema.parse({ ...request, title: "  Viagem  " })).toEqual({
      ...request,
      title: "Viagem",
    });
  });

  it("aceita valor inicial zero ou maior que o alvo", () => {
    expect(reasonOf({ initialSavedInCents: 0 })).toBeUndefined();
    expect(reasonOf({ initialSavedInCents: 900000 })).toBeUndefined();
  });

  it.each([
    [{ id: "trip" }, "invalid-id"],
    [{ title: "   " }, "title-required"],
    [{ targetInCents: 0 }, "invalid-target"],
    [{ targetInCents: -100 }, "invalid-target"],
    [{ targetInCents: 10.5 }, "invalid-target"],
    [{ initialSavedInCents: undefined }, "invalid-initial-saved"],
    [{ initialSavedInCents: -1 }, "invalid-initial-saved"],
    [{ dueDate: "30/06/2027" }, "invalid-due-date"],
    [{ dueDate: "" }, "invalid-due-date"],
  ])("recusa %j com o motivo", (input, reason) => {
    expect(reasonOf(input)).toBe(reason);
  });

  it("com vários erros, o primeiro motivo segue a ordem dos campos", () => {
    expect(reasonOf({ title: "", targetInCents: 0, dueDate: "" })).toBe("title-required");
  });
});

describe("os outros pedidos de metas", () => {
  it("o aporte precisa ser maior que zero, em centavos inteiros", () => {
    const reasonOfAmount = (amountInCents: number) =>
      contributeToGoalRequestSchema.safeParse({ transactionId: request.id, amountInCents }).error
        ?.issues[0]?.message;

    expect([1, 0, -5, 1.5].map(reasonOfAmount)).toEqual([
      undefined,
      "invalid-amount",
      "invalid-amount",
      "invalid-amount",
    ]);
  });

  it("um id malformado no endereço é de uma meta que não existe", () => {
    expect(goalAddressSchema.safeParse({ goalId: "nope" }).error?.issues[0]?.message).toBe(
      "goal-not-found",
    );
  });
});
