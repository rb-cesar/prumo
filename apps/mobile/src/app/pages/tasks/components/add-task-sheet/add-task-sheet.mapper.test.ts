import { describe, expect, it } from "vitest";
import { addTaskSheetMapper, type NewTaskForm } from "./add-task-sheet.mapper";

const emptyForm: NewTaskForm = {
  title: "Pagar a internet",
  dueDate: "",
  dueTime: "",
  priority: "medium",
  placement: "cycle",
  amountText: "",
  direction: "expense",
};

describe("addTaskSheetMapper", () => {
  it("campo vazio vira nulo", () => {
    expect(addTaskSheetMapper.toRequest("id", emptyForm)).toMatchObject({
      dueDate: null,
      dueTime: null,
      money: null,
    });
  });

  it("o valor digitado vai em centavos, ainda sem envelope", () => {
    const request = addTaskSheetMapper.toRequest("id", { ...emptyForm, amountText: "119,90" });

    expect(request.money).toEqual({
      amountInCents: 11990,
      direction: "expense",
      envelopeId: null,
    });
  });
});
