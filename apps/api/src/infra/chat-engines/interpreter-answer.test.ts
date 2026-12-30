import { describe, expect, it } from "vitest";
import { readInterpreterAnswer } from "./interpreter-answer.ts";

/** Uma quarta-feira. */
const today = "2026-12-02";
const read = (items: object[], mode: "create" | "find" | "edit" | "delete" = "create") =>
  readInterpreterAnswer({
    text: JSON.stringify({ items }),
    mode,
    today,
    envelopeNames: ["Mercado"],
  });

const target = { type: null, name: "dentista", days: null, status: null, amount: null };
const update = { sourceText: "x", action: "update", target, changes: { days: 2 } };

describe("a resposta do modelo hospedado", () => {
  it("vira um pedido de editar, com os dias já em data", () => {
    expect(read([update])).toEqual({
      kind: "lookup",
      mode: "edit",
      target: { type: null, name: "dentista", date: null, status: null, amountInCents: null },
      changes: { dueDate: "2026-12-04" },
    });
  });

  it("null tira o prazo e o valor; o que não veio fica como está", () => {
    const changes = { days: null, amount: null, title: "", done: null };
    expect(read([{ ...update, changes }])).toMatchObject({
      changes: { dueDate: null, amountInCents: null },
    });
    expect(read([{ ...update, changes: {} }])).toMatchObject({ changes: {} });
  });

  it("a aba escolhida vale mais que o verbo", () => {
    expect(read([update], "delete")).toMatchObject({ mode: "delete" });
  });

  it("vira itens a criar, só na aba Criar", () => {
    const expense = {
      sourceText: "paguei 45 no mercado",
      action: "createExpense",
      description: "Mercado",
      amount: 45,
      envelopeName: "Mercado",
    };
    expect(read([expense])).toMatchObject({ kind: "create", items: [{ amountInCents: 4500 }] });
    expect(read([expense], "delete")).toBeNull();
  });

  it("não aceita a meia-noite que ninguém disse", () => {
    const task = { action: "createTask", description: "Pagar a luz", time: "00:00", done: true };
    expect(read([{ ...task, sourceText: "paguei a luz" }])).toMatchObject({
      items: [{ time: null }],
    });
    expect(read([{ ...task, sourceText: "festa à meia-noite" }])).toMatchObject({
      items: [{ time: "00:00" }],
    });
  });

  it("fora do desenho é recusada", () => {
    expect(
      readInterpreterAnswer({ text: "oi", mode: "create", today, envelopeNames: [] }),
    ).toBeNull();
    expect(read([{ ...update, target: { ...target, type: "banco" } }])).toBeNull();
    expect(read([{ sourceText: "x", action: "apagarTudo" }])).toBeNull();
  });
});
