import { describe, expect, it } from "vitest";
import { Task } from "../../domain/tasks/task";
import { FixedClock } from "../../infra/fixed-clock";
import { InMemoryEnvelopeRepository } from "../../repositories/envelope.repository";
import { createFakeTasksRepository, type TasksRepository } from "../../repositories/tasks";
import { InMemoryTransactionRepository } from "../../repositories/transaction.repository";
import { TransactionService } from "../../services/transaction.service";
import { type CreateTask, TaskActions, taskActionNames } from "./task-actions";

/** Uma sexta-feira; o ciclo dela começa no domingo, dia 8. */
const today = "2026-11-13";

const payElectricity: CreateTask["parameters"] = {
  id: "task-1",
  title: "Pagar conta de luz",
  priority: "high",
  dueDate: "2026-11-14",
  placement: "cycle",
  money: null,
};

/** A action de verdade, com as tarefas em memória e o dia fixo. */
function setUp(tasks: TasksRepository = createFakeTasksRepository()) {
  const transactions = new InMemoryTransactionRepository();
  const clock = new FixedClock(today);
  const transactionService = new TransactionService(
    transactions,
    new InMemoryEnvelopeRepository(),
    clock,
  );
  const actions = new TaskActions({ tasks, transactionService, clock });
  const savedRecords = async () => (await tasks.list()).map((task) => task.toRecord());
  const savedTransactions = () => transactions.list();
  return { actions, savedRecords, savedTransactions };
}

describe("createTask", () => {
  it("grava a tarefa no ciclo de hoje e devolve o id dela", async () => {
    const { actions, savedRecords } = setUp();

    const result = await actions.run("createTask", payElectricity);

    expect(result).toEqual({ ok: true, output: { taskId: "task-1" } });
    expect(await savedRecords()).toEqual([
      {
        id: "task-1",
        title: "Pagar conta de luz",
        stage: "todo",
        priority: "high",
        dueDate: "2026-11-14",
        dueTime: null,
        cycleStart: "2026-11-08",
        money: null,
        doneDate: null,
      },
    ]);
  });

  it("grava o horário do dia junto do prazo", async () => {
    const { actions, savedRecords } = setUp();

    await actions.run("createTask", { ...payElectricity, dueTime: "20:30" });

    expect(await savedRecords()).toMatchObject([{ dueDate: "2026-11-14", dueTime: "20:30" }]);
  });

  it("no backlog, a tarefa fica sem ciclo", async () => {
    const { actions, savedRecords } = setUp();

    await actions.run("createTask", { ...payElectricity, placement: "backlog" });

    expect(await savedRecords()).toMatchObject([{ cycleStart: null }]);
  });

  it("sem prioridade informada, usa a média", async () => {
    const { actions, savedRecords } = setUp();
    const { priority: _notInformed, ...withoutPriority } = payElectricity;

    await actions.run("createTask", withoutPriority);

    expect(await savedRecords()).toMatchObject([{ priority: "medium" }]);
  });

  it.each([
    ["a pagar", "expense"],
    ["a receber", "income"],
  ] as const)("grava a tarefa com valor %s", async (_name, direction) => {
    const { actions, savedRecords } = setUp();
    const money = { amountInCents: 12000, direction, envelopeId: null };

    await actions.run("createTask", { ...payElectricity, money });

    expect(await savedRecords()).toMatchObject([{ money }]);
  });

  it.each([
    ["sem título", { title: "  " }, "title-required"],
    ["com um prazo que não existe", { dueDate: "2026-02-30" }, "invalid-date"],
    ["com um horário que não existe", { dueTime: "25:00" }, "invalid-time"],
    ["com horário e sem prazo", { dueDate: null, dueTime: "20:30" }, "time-needs-due-date"],
    [
      "com valor zero",
      { money: { amountInCents: 0, direction: "expense", envelopeId: null } },
      "invalid-amount",
    ],
    [
      "a receber com envelope",
      { money: { amountInCents: 100, direction: "income", envelopeId: "groceries" } },
      "envelope-only-for-expense",
    ],
  ] as const)("recusa a tarefa %s e não grava nada", async (_name, change, reason) => {
    const { actions, savedRecords } = setUp();

    const result = await actions.run("createTask", { ...payElectricity, ...change });

    expect(result).toEqual({ ok: false, reason });
    expect(await savedRecords()).toEqual([]);
  });

  it("a tarefa já feita nasce concluída hoje, no ciclo de hoje, mesmo pedida para o backlog", async () => {
    const { actions, savedRecords } = setUp();

    await actions.run("createTask", {
      ...payElectricity,
      dueDate: "2026-11-12",
      placement: "backlog",
      done: true,
    });

    expect(await savedRecords()).toMatchObject([
      { stage: "done", doneDate: today, cycleStart: "2026-11-08", dueDate: "2026-11-12" },
    ]);
  });

  it("sem dizer que já foi feita, a tarefa nasce em A fazer", async () => {
    const { actions, savedRecords } = setUp();

    await actions.run("createTask", { ...payElectricity, done: false });

    expect(await savedRecords()).toMatchObject([{ stage: "todo", doneDate: null }]);
  });

  it("o mesmo pedido repetido deixa uma tarefa só", async () => {
    const { actions, savedRecords } = setUp();

    await actions.run("createTask", payElectricity);
    await actions.run("createTask", payElectricity);

    expect(await savedRecords()).toHaveLength(1);
  });

  it("falha do banco não vira resultado: o erro continua sendo lançado", async () => {
    const { actions } = setUp({
      ...createFakeTasksRepository(),
      save: async () => {
        throw new Error("banco indisponível");
      },
    });

    await expect(actions.run("createTask", payElectricity)).rejects.toThrow("banco indisponível");
  });
});

describe("createTasks", () => {
  const callDentist: CreateTask["parameters"] = {
    id: "task-2",
    title: "Ligar para a dentista",
    dueDate: null,
    placement: "backlog",
    money: null,
  };

  it("grava todas as tarefas, no lugar de cada uma", async () => {
    const { actions, savedRecords } = setUp();

    const result = await actions.run("createTasks", { tasks: [payElectricity, callDentist] });

    expect(result).toEqual({ ok: true, output: { taskIds: ["task-1", "task-2"] } });
    expect(await savedRecords()).toMatchObject([
      { id: "task-1", cycleStart: "2026-11-08" },
      { id: "task-2", cycleStart: null },
    ]);
  });

  it("se uma tarefa não vale, nenhuma é gravada", async () => {
    const { actions, savedRecords } = setUp();

    const result = await actions.run("createTasks", {
      tasks: [payElectricity, { ...callDentist, title: " " }],
    });

    expect(result).toEqual({ ok: false, reason: "title-required" });
    expect(await savedRecords()).toEqual([]);
  });
});

describe("changeTaskStage", () => {
  const bill = Task.create({
    id: "bill",
    title: "Conta de luz",
    money: { amountInCents: 9000, direction: "expense", envelopeId: null },
  });
  const posting = { transactionId: "t1", envelopeId: "home" };

  function withBill(task: Task = bill) {
    return setUp(createFakeTasksRepository([task]));
  }

  it("conclui e lança no financeiro quando quem pede manda lançar", async () => {
    const { actions, savedRecords, savedTransactions } = withBill();

    const result = await actions.run("changeTaskStage", { taskId: "bill", stage: "done", posting });

    expect(result).toEqual({ ok: true, output: { taskId: "bill" } });
    expect(await savedRecords()).toMatchObject([{ stage: "done", doneDate: today }]);
    expect(await savedTransactions()).toMatchObject([
      { id: "t1", amountInCents: 9000, envelopeId: "home", taskId: "bill" },
    ]);
  });

  it("conclui sem lançar quando não há o que lançar", async () => {
    const { actions, savedTransactions } = withBill();

    await actions.run("changeTaskStage", { taskId: "bill", stage: "done", posting: null });

    expect(await savedTransactions()).toEqual([]);
  });

  it("reabrir remove o lançamento que a tarefa gerou", async () => {
    const { actions, savedTransactions } = withBill();
    await actions.run("changeTaskStage", { taskId: "bill", stage: "done", posting });

    await actions.run("changeTaskStage", { taskId: "bill", stage: "todo", posting: null });

    expect(await savedTransactions()).toEqual([]);
  });

  it("um lançamento que não vale não grava nada", async () => {
    const { actions, savedRecords, savedTransactions } = withBill();

    const result = await actions.run("changeTaskStage", {
      taskId: "bill",
      stage: "done",
      posting: { transactionId: "t1", envelopeId: null },
    });

    expect(result).toEqual({ ok: false, reason: "expense-needs-envelope" });
    expect(await savedRecords()).toMatchObject([{ stage: "todo" }]);
    expect(await savedTransactions()).toEqual([]);
  });

  it("recusa o que a tarefa recusa e a tarefa que não existe", async () => {
    const { actions } = withBill();

    expect(
      await actions.run("changeTaskStage", { taskId: "bill", stage: "doing", posting: null }),
    ).toEqual({ ok: false, reason: "doing-only-in-cycle" });
    expect(
      await actions.run("changeTaskStage", { taskId: "other", stage: "done", posting: null }),
    ).toEqual({ ok: false, reason: "task-not-found" });
  });
});

describe("grupo de tarefas", () => {
  it("tem um executor cadastrado para cada action do grupo", () => {
    const { actions } = setUp();

    const withoutHandler = taskActionNames.filter((name) => !actions.has(name));

    expect(taskActionNames).not.toEqual([]);
    expect(withoutHandler).toEqual([]);
  });
});
