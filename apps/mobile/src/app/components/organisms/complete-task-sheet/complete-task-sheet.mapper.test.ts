import { describe, expect, it } from "vitest";
import { expenseCompletion } from "@/tests/tasks";
import { completeTaskSheetMapper } from "./complete-task-sheet.mapper";

describe("completeTaskSheetMapper", () => {
  it("no gasto, mostra o envelope depois de lançar", () => {
    const view = completeTaskSheetMapper.toView(expenseCompletion(), null);

    expect(view.preview).toEqual({
      kind: "expense",
      envelopeName: "Mercado",
      afterText: "R$ 184 de R$ 1.100",
      fillRatio: 18420 / 110000,
      status: "ok",
    });
    expect([view.needsEnvelopeChoice, view.canPost]).toEqual([false, true]);
  });

  it("sem envelope na tarefa nem escolhido, não deixa lançar", () => {
    const completion = expenseCompletion({ envelopeIdFromTask: null });

    const view = completeTaskSheetMapper.toView(completion, null);

    expect([view.needsEnvelopeChoice, view.preview, view.canPost]).toEqual([true, null, false]);
  });

  it("na receita, mostra o saldo em conta antes e depois", () => {
    const completion = expenseCompletion({
      direction: "income",
      envelopeIdFromTask: null,
      envelopes: [],
      balance: { nowInCents: 330000, afterInCents: 390000 },
    });

    const view = completeTaskSheetMapper.toView(completion, null);

    expect(view.preview).toEqual({
      kind: "income",
      balanceNowText: "R$ 3.300,00",
      balanceAfterText: "R$ 3.900,00",
    });
    expect(view.questionText).toBe("Registrar R$ 184,20 como receita?");
  });
});
