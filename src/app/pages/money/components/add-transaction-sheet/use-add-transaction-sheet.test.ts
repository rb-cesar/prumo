import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { freezeDay, today } from "@/tests/freeze-day";
import { savedTransactions } from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { type NewTransactionForm, useAddTransactionSheet } from "./use-add-transaction-sheet";

const envelopeOptions = [{ id: "groceries", name: "Mercado" }];

async function submit(form: Partial<NewTransactionForm>) {
  freezeDay();
  const onClose = vi.fn();
  const { result } = renderHookWithQuery(() =>
    useAddTransactionSheet({ envelopeOptions, onClose }),
  );
  act(() => {
    for (const [field, value] of Object.entries(form)) {
      result.current.actions.change(field as keyof NewTransactionForm, value);
    }
  });
  await act(() => result.current.actions.submit());
  return {
    errorText: result.current.view.errorText,
    onClose,
    saved: await savedTransactions(),
  };
}

describe("useAddTransactionSheet", () => {
  it("registra um gasto com a data de hoje e o primeiro envelope, e fecha", async () => {
    const { saved, onClose } = await submit({ amountText: "42,90", description: "Almoço" });

    expect(saved[0]).toEqual({
      id: expect.any(String),
      kind: "expense",
      amountInCents: 4290,
      date: today,
      description: "Almoço",
      envelopeId: "groceries",
      taskId: null,
      goalId: null,
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("registra uma receita sem envelope, mesmo que um envelope esteja escolhido", async () => {
    const { saved } = await submit({ kind: "income", amountText: "800", description: "Freela" });

    expect(saved[0]?.envelopeId).toBeNull();
  });

  it.each([
    [{ amountText: "10", envelopeId: "" }, "Escolha o envelope do gasto."],
    [{ amountText: "abc" }, "O valor não parece certo. Use um formato como 120,50."],
    [{ amountText: "0" }, "O valor não parece certo. Use um formato como 120,50."],
  ])("recusa %j e continua aberta", async (form, message) => {
    const { errorText, onClose, saved } = await submit({ description: "Café", ...form });

    expect(errorText).toBe(message);
    expect(saved).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
  });
});
