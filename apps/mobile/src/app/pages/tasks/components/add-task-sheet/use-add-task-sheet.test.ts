import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { freezeDay } from "@/tests/freeze-day";
import { savedTasks } from "@/tests/records";
import { renderHookWithQuery } from "@/tests/render-with-query";
import { type NewTaskForm, useAddTaskSheet } from "./use-add-task-sheet";

const filledForm = {
  title: "Pagar a internet",
  dueDate: "",
  dueTime: "",
  priority: "medium",
  placement: "cycle",
  amountText: "",
  direction: "expense",
} as const satisfies NewTaskForm;

/** Preenche a folha e toca em Salvar. */
async function submitSheet(form: NewTaskForm) {
  freezeDay();
  const onClose = vi.fn();
  const { result } = renderHookWithQuery(() => useAddTaskSheet({ onClose }));
  act(() => {
    for (const field of Object.keys(form) as Array<keyof NewTaskForm>) {
      result.current.actions.change(field, form[field]);
    }
  });
  await act(() => result.current.actions.submit());
  return { result, onClose };
}

describe("useAddTaskSheet", () => {
  it("cria uma tarefa no ciclo com valor a pagar e fecha a folha", async () => {
    const { onClose } = await submitSheet({ ...filledForm, amountText: "119,90" });

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect((await savedTasks())[0]?.money?.amountInCents).toBe(11990);
  });

  it("cria uma tarefa com prazo e horário", async () => {
    await submitSheet({ ...filledForm, dueDate: "2026-11-14", dueTime: "20:30" });

    expect((await savedTasks())[0]).toMatchObject({ dueDate: "2026-11-14", dueTime: "20:30" });
  });

  it.each([
    ["sem título", { title: "   " }, "Escreva o que precisa ser feito."],
    [
      "com um valor que não é número",
      { amountText: "abc" },
      "O valor não parece certo. Use um formato como 120,50.",
    ],
    [
      "com valor zero",
      { amountText: "0" },
      "O valor não parece certo. Use um formato como 120,50.",
    ],
    ["com horário sem prazo", { dueTime: "20:30" }, "Escolha um prazo para usar o horário."],
  ])("recusa criar %s, avisa o motivo e não fecha", async (_case, change, message) => {
    const { result, onClose } = await submitSheet({ ...filledForm, ...change });

    expect(result.current.view.errorText).toBe(message);
    expect(onClose).not.toHaveBeenCalled();
    expect(await savedTasks()).toEqual([]);
  });

  it("apagar o prazo apaga o horário e trava o campo", () => {
    const { result } = renderHookWithQuery(() => useAddTaskSheet({ onClose: () => {} }));
    act(() => {
      result.current.actions.changeDueDate("2026-11-14");
      result.current.actions.change("dueTime", "20:30");
    });

    act(() => result.current.actions.changeDueDate(""));

    expect([result.current.view.form.dueTime, result.current.view.isTimeDisabled]).toEqual([
      "",
      true,
    ]);
  });
});
