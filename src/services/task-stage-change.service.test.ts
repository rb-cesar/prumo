import { describe, expect, it } from "vitest";
import { FixedClock } from "../infra/fixed-clock";
import { InMemoryEnvelopeRepository } from "../repositories/envelope.repository";
import { InMemoryTaskRepository } from "../repositories/task.repository";
import { InMemoryTransactionRepository } from "../repositories/transaction.repository";
import { type NewTaskInput, newTaskSchema, type Task } from "../schemas/task.schema";
import { TaskStageChangeService } from "./task-stage-change.service";
import { TransactionService } from "./transaction.service";

const today = "2026-11-13";
const currentCycleStart = "2026-11-08";

function makeTask(overrides: Partial<NewTaskInput> = {}): Task {
  return newTaskSchema.parse({ id: "task-1", title: "Pagar conta de luz", ...overrides });
}

const bill = makeTask({
  id: "bill",
  title: "Conta de luz",
  money: { amountInCents: 9000, direction: "expense", envelopeId: "home" },
});
const plain = makeTask({ id: "plain", title: "Ligar" });

function setUp(seed: Task[] = []) {
  const tasks = new InMemoryTaskRepository(seed);
  const transactions = new InMemoryTransactionRepository();
  const clock = new FixedClock(today);
  const transactionService = new TransactionService(
    transactions,
    new InMemoryEnvelopeRepository(),
    clock,
  );
  const service = new TaskStageChangeService(tasks, transactionService, clock);
  return { service, tasks, transactions };
}

describe("TaskStageChangeService: o que a mudança mexe", () => {
  const { service } = setUp();
  const paidBill = service.movedTask(bill, "done", today);

  it("concluir uma tarefa com valor pergunta se lança", () => {
    expect(service.completionToAsk(bill, "done")?.amountInCents).toBe(9000);
  });

  it("não pergunta sem valor, nem quando a etapa não é Feito, nem se já estava feita", () => {
    expect(service.completionToAsk(plain, "done")).toBeNull();
    expect(service.completionToAsk(bill, "todo")).toBeNull();
    expect(service.completionToAsk(paidBill, "done")).toBeNull();
  });

  it("reabrir uma concluída remove o lançamento dela", () => {
    expect(service.removesPostedTransaction(paidBill, "todo")).toBe(true);
    expect(service.removesPostedTransaction(bill, "done")).toBe(false);
  });

  it("o lançamento é o da conclusão, com o dia de hoje", () => {
    const transaction = service.postedTransaction(bill, "done", {
      id: "t1",
      today,
      envelopeId: null,
    });

    expect(transaction).toMatchObject({
      id: "t1",
      amountInCents: 9000,
      date: today,
      envelopeId: "home",
      taskId: "bill",
    });
  });

  it("sem conclusão com valor, não há lançamento", () => {
    expect(
      service.postedTransaction(plain, "done", { id: "t1", today, envelopeId: null }),
    ).toBeNull();
    expect(service.movedTask(plain, "done", today).doneDate).toBe(today);
  });
});

describe("TaskStageChangeService: etapas", () => {
  const { service } = setUp();
  const toggled = (task: Task, onDay: string) =>
    service.movedTask(task, service.toggledStage(task), onDay);

  it("conclui uma tarefa aberta e guarda o dia", () => {
    const done = toggled(makeTask(), today);

    expect([done.stage, done.doneDate]).toEqual(["done", today]);
  });

  it("reabre uma feita em A fazer e apaga a data de conclusão", () => {
    const reopened = toggled(toggled(makeTask(), today), "2026-11-14");

    expect([reopened.stage, reopened.doneDate]).toEqual(["todo", null]);
  });

  it("troca de etapa em qualquer direção", () => {
    const inCycle = makeTask({ cycleStart: currentCycleStart });

    const doing = service.movedTask(inCycle, "doing", today);
    const backToTodo = service.movedTask(doing, "todo", today);

    expect([doing.stage, backToTodo.stage]).toEqual(["doing", "todo"]);
  });

  it("não deixa uma tarefa do backlog ficar em Fazendo", () => {
    expect(() => service.movedTask(makeTask(), "doing", today)).toThrow("doing-only-in-cycle");
  });

  it("devolve outra instância e deixa a original como estava", () => {
    const original = makeTask();

    toggled(original, today);

    expect(original.stage).toBe("todo");
  });

  it("o horário continua quando a tarefa muda de etapa", () => {
    const task = makeTask({
      dueDate: "2026-11-14",
      dueTime: "20:30",
      cycleStart: currentCycleStart,
    });

    expect(service.movedTask(task, "doing", today).dueTime).toBe("20:30");
  });
});

describe("TaskStageChangeService.change", () => {
  const unassigned = makeTask({
    id: "bill",
    title: "Conta de luz",
    money: { amountInCents: 9000, direction: "expense", envelopeId: null },
  });
  const posting = { transactionId: "t1", envelopeId: "home" };

  it("conclui e lança no financeiro quando quem pede manda lançar", async () => {
    const { service, tasks, transactions } = setUp([unassigned]);

    await service.change({ taskId: "bill", stage: "done", posting });

    expect(await tasks.list()).toMatchObject([{ stage: "done", doneDate: today }]);
    expect(await transactions.list()).toMatchObject([
      { id: "t1", amountInCents: 9000, envelopeId: "home", taskId: "bill" },
    ]);
  });

  it("conclui sem lançar quando não há o que lançar", async () => {
    const { service, transactions } = setUp([unassigned]);

    await service.change({ taskId: "bill", stage: "done", posting: null });

    expect(await transactions.list()).toEqual([]);
  });

  it("reabrir remove o lançamento que a tarefa gerou", async () => {
    const { service, transactions } = setUp([unassigned]);
    await service.change({ taskId: "bill", stage: "done", posting });

    await service.change({ taskId: "bill", stage: "todo", posting: null });

    expect(await transactions.list()).toEqual([]);
  });

  it("um lançamento que não vale não grava nada", async () => {
    const { service, tasks, transactions } = setUp([unassigned]);

    await expect(
      service.change({
        taskId: "bill",
        stage: "done",
        posting: { transactionId: "t1", envelopeId: null },
      }),
    ).rejects.toMatchObject({ reason: "expense-needs-envelope" });
    expect(await tasks.list()).toMatchObject([{ stage: "todo" }]);
    expect(await transactions.list()).toEqual([]);
  });

  it("recusa o que a tarefa recusa e a tarefa que não existe", async () => {
    const { service } = setUp([unassigned]);

    await expect(
      service.change({ taskId: "bill", stage: "doing", posting: null }),
    ).rejects.toMatchObject({ reason: "doing-only-in-cycle" });
    await expect(
      service.change({ taskId: "other", stage: "done", posting: null }),
    ).rejects.toMatchObject({ reason: "task-not-found" });
  });
});
