import type { TaskPlan } from "@prumo/shared/schemas/chat.schema";
import { describe, expect, it } from "vitest";
import { DueMomentService } from "./due-moment.service.ts";
import { type DraftedTask, TaskPlanService } from "./task-plan.service.ts";

const taskPlanService = new TaskPlanService(new DueMomentService());

/** Uma quarta-feira. */
const today = "2026-12-02";

const taskId = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

function drafted(change: Partial<DraftedTask> = {}): DraftedTask {
  return {
    id: taskId(1),
    sourceText: "ligar para a dentista",
    title: "",
    days: null,
    time: null,
    done: false,
    amountInCents: null,
    direction: null,
    ...change,
  };
}

function planOf(...tasks: DraftedTask[]) {
  return taskPlanService.add([], tasks, today);
}

function firstCard(plan: TaskPlan) {
  const [card] = taskPlanService.evaluatedCards(plan, today);
  if (card === undefined) throw new Error("o plano está vazio");
  return card;
}

describe("TaskPlanService: tarefa que já foi feita", () => {
  it("nasce marcada e concluída, com o dia em que aconteceu", () => {
    const plan = planOf(drafted({ sourceText: "joguei LOL ontem", done: true, days: -1 }));
    const card = firstCard(plan);

    expect(card).toMatchObject({
      isDone: true,
      isMarked: true,
      dueDate: "2026-12-01",
      problem: null,
    });
    expect(taskPlanService.confirmedTasks(plan, today)).toMatchObject([{ closedDate: today }]);
  });

  it("sem dia, fica sem prazo e continua concluída", () => {
    const card = firstCard(planOf(drafted({ done: true })));

    expect(card).toMatchObject({ isDone: true, dueDate: "" });
  });

  it("leva ao que se grava: fechada hoje, mesmo com prazo longe", () => {
    const plan = planOf(drafted({ done: true, days: 30 }));

    const [confirmed] = taskPlanService.confirmedTasks(plan, today);

    expect(confirmed).toMatchObject({ closedDate: today });
  });

  it("sem prazo, um horário digitado é apagado", () => {
    const plan = taskPlanService.change(planOf(drafted()), taskId(1), { dueTime: "09:00" }, today);

    expect(firstCard(plan)).toMatchObject({ dueTime: "", problem: null, isMarked: true });
  });

  it("um valor que não é número é um problema", () => {
    const plan = taskPlanService.change(
      planOf(drafted()),
      taskId(1),
      { amountText: "muito" },
      today,
    );

    expect(firstCard(plan)).toMatchObject({ problem: "amount-not-a-number", isMarked: false });
  });

  it("o cartão em ordem diz o valor em centavos; com problema, não", () => {
    const plan = planOf(drafted({ amountInCents: 8000 }));
    const blank = taskPlanService.change(plan, taskId(1), { title: "" }, today);

    expect(taskPlanService.evaluatedCards(plan, today)[0]?.amountInCents).toBe(8000);
    expect(taskPlanService.evaluatedCards(blank, today)[0]?.amountInCents).toBeNull();
  });

  it("mexer em outro cartão não muda este", () => {
    const plan = taskPlanService.change(
      planOf(drafted(), drafted({ id: taskId(2) })),
      taskId(2),
      { title: "Outra" },
      today,
    );

    expect(taskPlanService.evaluatedCards(plan, today)[0]).toMatchObject({
      title: "ligar para a dentista",
    });
  });
});

describe("TaskPlanService: os valores", () => {
  it("lista o valor de cada cartão que tem um, marcado ou não", () => {
    const born = planOf(
      drafted({ amountInCents: 8000 }),
      drafted({ id: taskId(2) }),
      drafted({ id: taskId(3), amountInCents: 150 }),
    );

    const plan = taskPlanService.toggle(born, taskId(3), today);

    expect(taskPlanService.amountsInCents(plan)).toEqual([8000, 150]);
  });
});

describe("TaskPlanService: o que vai para a gravação", () => {
  it("só os marcados, já no formato que o service grava", () => {
    const born = planOf(
      drafted({ days: 1, time: "09:00", amountInCents: 12000, direction: "expense" }),
      drafted({ id: taskId(2), sourceText: "não vou gravar" }),
    );

    const plan = taskPlanService.toggle(born, taskId(2), today);

    expect(taskPlanService.confirmedTasks(plan, today)).toEqual([
      {
        id: taskId(1),
        title: "ligar para a dentista",
        priority: "medium",
        dueDate: "2026-12-03",
        dueTime: "09:00",
        milestoneId: null,
        closedDate: null,
        money: { amountInCents: 12000, direction: "expense", envelopeId: null },
      },
    ]);
  });

  it("sem valor, a tarefa não tem dinheiro", () => {
    expect(taskPlanService.confirmedTasks(planOf(drafted()), today)).toMatchObject([
      { money: null, dueDate: null },
    ]);
  });

  it("nada marcado, nada para gravar", () => {
    const plan = taskPlanService.toggle(planOf(drafted()), taskId(1), today);

    expect(taskPlanService.confirmedTasks(plan, today)).toEqual([]);
  });
});
