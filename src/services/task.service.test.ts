import { describe, expect, it } from "vitest";
import { FixedClock } from "@/tests/fixed-clock";
import { expenseOf, makeTask } from "@/tests/records";
import { InMemoryTaskRepository } from "../repositories/task.repository";
import type { Task } from "../schemas/task.schema";
import { taskCatalog } from "../schemas/task-catalog.schema";
import { type TaskRequest, TaskService } from "./task.service";

const today = "2026-11-13";

/** O service de verdade, com as tarefas em memória e o dia fixo. */
function setUp(...tasks: Task[]) {
  const repository = new InMemoryTaskRepository(tasks);
  return {
    repository,
    taskService: new TaskService(repository, new FixedClock(today)),
    saved: () => repository.list(),
    /** O que aconteceu, na ordem: "created por person". */
    happened: () =>
      repository.recorded.flatMap(({ kinds, origin }) =>
        kinds.map((kind) => `${kind} por ${origin}`),
      ),
  };
}

const payElectricity: TaskRequest = {
  id: "task-1",
  title: "Pagar conta de luz",
  dueDate: "2026-11-14",
};

describe("TaskService: criar", () => {
  it("só com o título e o prazo, nasce aberta, solta, sem valor e com prioridade média", async () => {
    const { taskService, saved, happened } = setUp();

    const task = await taskService.createTask(payElectricity);

    expect(task).toEqual({
      id: "task-1",
      title: "Pagar conta de luz",
      status: "open",
      priority: "medium",
      dueDate: "2026-11-14",
      dueTime: null,
      milestoneId: null,
      money: null,
      closedDate: null,
    });
    expect(await saved()).toEqual([task]);
    expect(happened()).toEqual(["created por person"]);
  });

  it("um gasto já pago é uma tarefa que nasce fechada no dia dele", async () => {
    const { taskService, saved, happened } = setUp();

    await taskService.createTask(
      {
        id: "a",
        title: "Mercado",
        money: expenseOf(4500, "groceries"),
        closedDate: "2026-11-12",
      },
      "chat",
    );

    expect(await saved()).toMatchObject([{ status: "closed", closedDate: "2026-11-12" }]);
    expect(happened()).toEqual(["created por chat", "closed por chat"]);
  });

  it("o mesmo pedido repetido não cria outra, nem desfaz o que mudou depois", async () => {
    const { taskService, saved, happened } = setUp();
    await taskService.createTask(payElectricity);
    await taskService.closeTask("task-1");

    const repeated = await taskService.createTask(payElectricity);

    expect(repeated.status).toBe("closed");
    expect(await saved()).toHaveLength(1);
    expect(happened()).toEqual(["created por person", "closed por person"]);
  });

  it.each([
    ["sem título", { title: "  " }, "title-required"],
    ["com um prazo que não existe", { dueDate: "2026-02-30" }, "invalid-date"],
    ["com um horário que não existe", { dueTime: "25:00" }, "invalid-time"],
    ["com horário e sem prazo", { dueDate: null, dueTime: "20:30" }, "time-needs-due-date"],
    ["com valor zero", { money: expenseOf(0) }, "invalid-amount"],
    [
      "a receber com envelope",
      { money: { amountInCents: 100, direction: "income", envelopeId: "groceries" } },
      "envelope-only-for-expense",
    ],
    ["fechada amanhã", { closedDate: "2026-11-14" }, "closed-date-in-future"],
  ] as const)("recusa a tarefa %s e não grava nada", async (_name, change, reason) => {
    const { taskService, saved } = setUp();

    await expect(taskService.createTask({ ...payElectricity, ...change })).rejects.toMatchObject({
      reason,
    });
    expect(await saved()).toEqual([]);
  });

  it("de várias, se uma não vale, nenhuma é gravada", async () => {
    const { taskService, saved } = setUp();

    await expect(
      taskService.createTasks([payElectricity, { id: "task-2", title: " " }]),
    ).rejects.toMatchObject({ reason: "title-required" });
    expect(await saved()).toEqual([]);
  });

  it("falha do banco não vira recusa: o erro continua sendo lançado", async () => {
    const { repository, taskService } = setUp();
    repository.record = async () => {
      throw new Error("banco indisponível");
    };

    await expect(taskService.createTask(payElectricity)).rejects.toThrow("banco indisponível");
  });
});

describe("TaskService: editar", () => {
  it("muda só o que veio", async () => {
    const money = expenseOf(35000, "housing");
    const { taskService, saved, happened } = setUp(
      makeTask({ dueDate: today, dueTime: "09:00", money }),
    );

    await taskService.editTask("task-1", { dueDate: "2026-11-20" }, "flow");

    expect(await saved()).toMatchObject([{ dueDate: "2026-11-20", dueTime: "09:00", money }]);
    expect(happened()).toEqual(["edited por flow"]);
  });

  it("tirar o prazo tira o horário", async () => {
    const { taskService, saved } = setUp(makeTask({ dueDate: today, dueTime: "09:00" }));

    await taskService.editTask("task-1", { dueDate: null });

    expect(await saved()).toMatchObject([{ dueDate: null, dueTime: null }]);
  });

  it("uma edição que não muda nada não vira acontecimento", async () => {
    const { taskService, happened } = setUp(makeTask({ dueDate: today, money: expenseOf(100) }));

    await taskService.editTask("task-1", { dueDate: today, money: expenseOf(100) });

    expect(happened()).toEqual([]);
  });

  it("recusa a edição que quebra uma regra, e a tarefa fica como estava", async () => {
    const task = makeTask({ closedDate: "2026-11-10" });
    const { taskService, saved } = setUp(task);

    await expect(
      taskService.editTask("task-1", { closedDate: "2026-11-14" }),
    ).rejects.toMatchObject({ reason: "closed-date-in-future" });
    await expect(taskService.editTask("task-1", { title: "" })).rejects.toMatchObject({
      reason: "title-required",
    });
    expect(await saved()).toEqual([task]);
  });
});

describe("TaskService: fechar, reabrir e remover", () => {
  it("fecha hoje, e fechar de novo não muda o dia nem conta duas vezes", async () => {
    const { taskService, saved, happened } = setUp(
      makeTask({ id: "aberta" }),
      makeTask({ id: "antiga", closedDate: "2026-11-01" }),
    );

    await taskService.closeTask("aberta");
    await taskService.closeTask("antiga");

    expect(await saved()).toMatchObject([
      { status: "closed", closedDate: today },
      { closedDate: "2026-11-01" },
    ]);
    expect(happened()).toEqual(["closed por person"]);
  });

  it("reabrir faz o valor voltar a ser a pagar", async () => {
    const money = expenseOf(18740);
    const { taskService, saved, happened } = setUp(makeTask({ closedDate: today, money }));

    await taskService.reopenTask("task-1");
    await taskService.reopenTask("task-1");

    expect(await saved()).toMatchObject([{ status: "open", closedDate: null, money }]);
    expect(happened()).toEqual(["reopened por person"]);
  });

  it("remove a tarefa", async () => {
    const { taskService, saved, happened } = setUp(makeTask());

    await taskService.removeTask("task-1", "flow");

    expect(await saved()).toEqual([]);
    expect(happened()).toEqual(["removed por flow"]);
  });

  it("recusa mexer numa tarefa que não existe", async () => {
    const { taskService } = setUp();

    await expect(taskService.closeTask("outra")).rejects.toMatchObject({
      reason: "task-not-found",
    });
  });
});

describe("TaskService e o catálogo", () => {
  it("só oferece o que o service sabe fazer", () => {
    const { taskService } = setUp();

    expect(taskCatalog.filter((entry) => typeof taskService[entry.name] !== "function")).toEqual(
      [],
    );
  });
});
