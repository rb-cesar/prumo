import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/tests/fake-api";
import { renderHookWithQuery } from "@/tests/render-with-query";
import type { NewGoalForm } from "./new-goal-sheet.mapper";
import { useNewGoalSheet } from "./use-new-goal-sheet";

const filledForm: NewGoalForm = {
  title: "Notebook",
  targetText: "4.000,00",
  initialSavedText: "",
  dueDate: "2026-12-30",
};

/** Preenche a folha e toca em Salvar. */
async function submitSheet(form: NewGoalForm) {
  const onClose = vi.fn();
  const { result } = renderHookWithQuery(() => useNewGoalSheet({ onClose }));
  act(() => {
    for (const field of Object.keys(form) as Array<keyof NewGoalForm>) {
      result.current.actions.change(field, form[field]);
    }
  });
  await act(() => result.current.actions.submit());
  return { result, onClose };
}

const sentGoals = () => fakeApi.requestsTo("POST /goals").map((request) => request.body);

describe("useNewGoalSheet", () => {
  it("pede a meta à API e fecha a folha", async () => {
    fakeApi.answer("POST /goals", 201);
    const { onClose } = await submitSheet(filledForm);

    expect(onClose).toHaveBeenCalled();
    expect(sentGoals()).toEqual([
      {
        id: expect.any(String),
        title: "Notebook",
        targetInCents: 400000,
        initialSavedInCents: 0,
        dueDate: "2026-12-30",
      },
    ]);
  });

  it("leva o valor que a pessoa já tem", async () => {
    fakeApi.answer("POST /goals", 201);
    await submitSheet({ ...filledForm, initialSavedText: "1.500,50" });

    expect(sentGoals()).toMatchObject([{ initialSavedInCents: 150050 }]);
  });

  it.each([
    ["título vazio", { title: " " }, "Escreva o nome da meta."],
    ["valor que não é número", { targetText: "abc" }, "O valor da meta não parece certo."],
    ["valor zero", { targetText: "0" }, "O valor da meta não parece certo."],
    ["valor inicial que não é número", { initialSavedText: "x" }, "O valor que você já tem"],
    ["prazo vazio", { dueDate: "" }, "Escolha o prazo da meta."],
  ])("recusa %s, avisa e nem chama a API", async (_name, change, message) => {
    const { result, onClose } = await submitSheet({ ...filledForm, ...change });

    expect(result.current.view.errorText).toContain(message);
    expect(onClose).not.toHaveBeenCalled();
    expect(sentGoals()).toEqual([]);
  });

  it("mostra a recusa que vem da API", async () => {
    fakeApi.refuse("POST /goals", 422, "due-date-in-past");
    const { result, onClose } = await submitSheet({ ...filledForm, dueDate: "2026-11-12" });

    expect(result.current.view.errorText).toBe("O prazo precisa ser hoje ou depois.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("sem internet, mantém o que foi digitado, e tentar de novo pede a mesma meta", async () => {
    fakeApi.goOffline();
    const { result, onClose } = await submitSheet(filledForm);
    expect(result.current.view.errorText).toContain("Confira a internet");
    expect(result.current.view.form).toEqual(filledForm);

    fakeApi.goOffline(false);
    fakeApi.answer("POST /goals", 201);
    await act(() => result.current.actions.submit());

    const [failed, repeated] = sentGoals();
    expect(repeated).toEqual(failed);
    expect(onClose).toHaveBeenCalled();
  });
});
