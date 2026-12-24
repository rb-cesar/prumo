import { describe, expect, it } from "vitest";
import { eventFactory } from "./event-factory.ts";
import { eventDefinitions } from "./registry.ts";

const draft = { subjectId: "1", actor: "person" } as const;

describe("factory de eventos", () => {
  it("monta a casca e deixa o assunto com o especialista do tipo", () => {
    expect(eventFactory.create("task.closed", { ...draft, data: { title: "Pagar" } })).toEqual({
      type: "task.closed",
      subject: { kind: "task", id: "1" },
      actor: "person",
      data: { title: "Pagar" },
    });
  });

  it("recusa o data fora do formato do tipo, e o tipo que não existe", () => {
    const wrong = { ...draft, data: {} as { title: string } };
    expect(() => eventFactory.create("task.closed", wrong)).toThrow();
    const unknown = { type: "x", subject: { kind: "task", id: "1" }, actor: "person", data: {} };
    expect(() => eventFactory.describe(unknown as never)).toThrow("unknown-event-type");
  });

  it("conta o que aconteceu numa frase", () => {
    const due = { date: null, time: null };
    const moved = eventFactory.create("task.due-date-changed", {
      ...draft,
      data: { title: "Pagar", before: due, after: { date: "2026-12-30", time: "09:00" } },
    });
    const priced = eventFactory.create("task.amount-changed", {
      ...draft,
      data: { title: "Pagar", before: null, after: { amountInCents: 9990, direction: "expense" } },
    });
    expect(eventFactory.describe(moved)).toBe("mudou o prazo de Pagar para 30/12/2026 às 09:00");
    expect(eventFactory.describe(priced)).toBe("mudou o valor de Pagar para R$ 99,90");
  });

  it("não tem dois especialistas para o mesmo tipo", () => {
    const types = eventDefinitions.map(({ type }) => type);
    expect(new Set(types).size).toBe(types.length);
  });
});
