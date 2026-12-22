import { describe, expect, it } from "vitest";
import { expenseOf, makeTask } from "@/tests/records";
import { TaskListService } from "./task-list.service";

const today = "2026-11-13";
const service = new TaskListService();
const idsOf = (tasks: ReadonlyArray<{ id: string }>) => tasks.map(({ id }) => id);

describe("TaskListService.matching", () => {
  const tasks = [
    makeTask({ id: "comum", milestoneId: "room" }),
    makeTask({ id: "valor", milestoneId: "room", money: expenseOf(100) }),
    makeTask({ id: "alta", milestoneId: "room", priority: "high" }),
    makeTask({ id: "solta" }),
    makeTask({ id: "fechada", closedDate: today, money: expenseOf(100), priority: "high" }),
  ];

  it.each([
    ["open", ["alta", "comum", "valor", "solta"]],
    ["money", ["valor"]],
    ["high", ["alta"]],
    ["loose", ["solta"]],
    ["closed", ["fechada"]],
  ] as const)("o filtro %s mostra %j", (filter, expected) => {
    expect(idsOf(service.matching(tasks, filter, today))).toEqual(expected);
  });

  it("não altera a lista original", () => {
    service.matching(tasks, "open", today);

    expect(idsOf(tasks)[0]).toBe("comum");
  });
});

describe("TaskListService: ordem", () => {
  it("abertas por prazo, sem prazo por último, e no empate a mais prioritária antes", () => {
    const tasks = [
      makeTask({ id: "sem-prazo", priority: "high" }),
      makeTask({ id: "depois", dueDate: "2026-11-20" }),
      makeTask({ id: "hoje-baixa", dueDate: today, priority: "low" }),
      makeTask({ id: "hoje-alta", dueDate: today, priority: "high" }),
    ];

    expect(idsOf(service.openOf(tasks, today))).toEqual([
      "hoje-alta",
      "hoje-baixa",
      "depois",
      "sem-prazo",
    ]);
  });

  it("fechadas da mais recente para a mais antiga", () => {
    const tasks = [
      makeTask({ id: "antiga", closedDate: "2026-11-01" }),
      makeTask({ id: "nova", closedDate: "2026-11-12" }),
    ];

    expect(idsOf(service.closedOf(tasks, today))).toEqual(["nova", "antiga"]);
  });
});

describe("TaskListService.forToday", () => {
  const tasks = [
    makeTask({ id: "amanha", dueDate: "2026-11-14" }),
    makeTask({ id: "hoje", dueDate: today }),
    makeTask({ id: "atrasada", dueDate: "2026-11-10" }),
    makeTask({ id: "sem-prazo" }),
    makeTask({ id: "feita", dueDate: today, closedDate: today }),
  ];

  it("fica com as abertas de hoje e as atrasadas, com os dias de atraso", () => {
    expect(service.forToday(tasks, today)).toMatchObject([
      { id: "atrasada", overdueDays: 3 },
      { id: "hoje", overdueDays: null },
    ]);
  });

  it("uma tarefa fechada não está atrasada, mesmo com o prazo vencido", () => {
    const task = makeTask({ dueDate: "2026-11-01", closedDate: today });

    expect(service.detailOf([task], "task-1", today)?.overdueDays).toBeNull();
    expect(service.detailOf([task], "outra", today)).toBeNull();
  });
});
