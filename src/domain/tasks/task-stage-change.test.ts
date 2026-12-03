import { describe, expect, it } from "vitest";
import { Task } from "./task";
import { TaskStageChange } from "./task-stage-change";

const today = "2026-11-13";
const bill = Task.create({
  id: "bill",
  title: "Conta de luz",
  money: { amountInCents: 9000, direction: "expense", envelopeId: "home" },
});
const paidBill = bill.moveToStage("done", today);
const plain = Task.create({ id: "plain", title: "Ligar" });

describe("TaskStageChange", () => {
  it("concluir uma tarefa com valor pergunta se lança", () => {
    expect(TaskStageChange.of(bill, "done").completionToAsk?.amountInCents).toBe(9000);
  });

  it("não pergunta sem valor, nem quando a etapa não é Feito, nem se já estava feita", () => {
    expect(TaskStageChange.of(plain, "done").completionToAsk).toBeNull();
    expect(TaskStageChange.of(bill, "todo").completionToAsk).toBeNull();
    expect(TaskStageChange.of(paidBill, "done").completionToAsk).toBeNull();
  });

  it("reabrir uma concluída remove o lançamento dela", () => {
    expect(TaskStageChange.of(paidBill, "todo").removesPostedTransaction).toBe(true);
    expect(TaskStageChange.of(bill, "done").removesPostedTransaction).toBe(false);
  });

  it("o lançamento é o da conclusão, com o dia de hoje", () => {
    const transaction = TaskStageChange.of(bill, "done").postedTransaction({
      id: "t1",
      today,
      envelopeId: null,
    });

    expect(transaction?.toRecord()).toMatchObject({
      id: "t1",
      amountInCents: 9000,
      date: today,
      envelopeId: "home",
      taskId: "bill",
    });
  });

  it("sem conclusão com valor, não há lançamento", () => {
    const change = TaskStageChange.of(plain, "done");

    expect(change.postedTransaction({ id: "t1", today, envelopeId: null })).toBeNull();
    expect(change.movedTask(today).doneDate).toBe(today);
  });
});
