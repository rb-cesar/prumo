import { describe, expect, it } from "vitest";
import { goalRowSchema, goalSchema } from "./goal.schema";

const row = {
  id: "trip",
  title: "Viagem de julho",
  target_in_cents: 500000,
  initial_saved_in_cents: 0,
  due_date: "2020-01-01",
};

describe("goalRowSchema", () => {
  it("lê uma meta gravada, mesmo com o prazo já passado", () => {
    expect(goalRowSchema.parse(row)).toEqual({
      id: "trip",
      title: "Viagem de julho",
      targetInCents: 500000,
      initialSavedInCents: 0,
      dueDate: "2020-01-01",
    });
  });

  it("recusa a linha que não vale como meta", () => {
    expect(goalRowSchema.safeParse({ ...row, target_in_cents: 0 }).success).toBe(false);
    expect(goalRowSchema.safeParse({ ...row, title: "  " }).success).toBe(false);
  });
});

describe("goalSchema", () => {
  it("aponta primeiro o motivo do primeiro campo errado, na ordem dos campos", () => {
    const result = goalSchema.safeParse({
      id: "trip",
      title: "",
      targetInCents: 0,
      initialSavedInCents: 0,
      dueDate: "",
    });

    expect(result.error?.issues[0]?.message).toBe("title-required");
  });
});
