import { describe, expect, it } from "vitest";
import { newTaskSchema, type Task } from "../../../../schemas/task.schema";
import { Payables } from "./payables";

const today = "2026-11-13";

function payableTask(
  id: string,
  title: string,
  direction: "expense" | "income",
  amountInCents: number,
  dueDate?: string,
) {
  return newTaskSchema.parse({
    id,
    title,
    ...(dueDate === undefined ? {} : { dueDate }),
    money: { amountInCents, direction, envelopeId: null },
  });
}

describe("Payables (BR-F10)", () => {
  it("lista as abertas com valor, por prazo, sem prazo por último", () => {
    const noDate = payableTask("no-date", "Sem data", "expense", 1000);
    const soon = payableTask("soon", "Luz", "expense", 18740, "2026-11-15");
    const receivable = payableTask("receive", "Freela", "income", 80000, "2026-11-14");
    const withoutMoney = newTaskSchema.parse({ id: "plain", title: "Ligar" });
    const finished: Task = {
      ...payableTask("done", "Paga", "expense", 500),
      stage: "done",
      doneDate: today,
    };

    const rows = new Payables([noDate, soon, receivable, withoutMoney, finished]).toRowViews(today);

    expect(rows.map((row) => [row.id, row.dayText, row.amountText])).toEqual([
      ["receive", "Amanhã", "R$ 800,00"],
      ["soon", "dom, 15 nov", "R$ 187,40"],
      ["no-date", "Sem prazo", "R$ 10,00"],
    ]);
  });

  it("mostra o horário junto do dia", () => {
    const withTime = newTaskSchema.parse({
      id: "luz",
      title: "Luz",
      dueDate: "2026-11-15",
      dueTime: "18:00",
      money: { amountInCents: 18740, direction: "expense", envelopeId: null },
    });

    expect(new Payables([withTime]).toRowViews(today)[0]?.dayText).toBe("dom, 15 nov · 18:00");
  });

  it("guarda o sentido do valor, a pagar ou a receber", () => {
    const rows = new Payables([payableTask("a", "Luz", "expense", 100)]).toRowViews(today);

    expect(rows[0]?.direction).toBe("expense");
  });

  it("fica vazia quando não há tarefa com valor", () => {
    expect(
      new Payables([newTaskSchema.parse({ id: "plain", title: "Ligar" })]).toRowViews(today),
    ).toEqual([]);
  });
});
