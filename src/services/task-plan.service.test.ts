import { describe, expect, it } from "vitest";
import type { DraftedTask, TaskPlan } from "../schemas/task-plan.schema";
import { TaskPlanService } from "./task-plan.service";

const taskPlanService = new TaskPlanService();

const today = "2026-12-02";

function drafted(change: Partial<DraftedTask> = {}): DraftedTask {
  return {
    id: "task-1",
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
  it("nasce marcada, com o prazo dito, e grava fechada hoje", () => {
    const plan = planOf(drafted({ sourceText: "joguei LOL ontem", done: true, days: -1 }));

    expect(firstCard(plan)).toMatchObject({
      isDone: true,
      isMarked: true,
      dueDate: "2026-12-01",
      problem: null,
    });
    expect(taskPlanService.confirmedTasks(plan, today)).toMatchObject([
      { status: "closed", closedDate: today },
    ]);
  });

  it("desmarcar o 'já feita' volta a gravar aberta", () => {
    const plan = planOf(drafted({ done: true }));

    const reopened = taskPlanService.change(plan, "task-1", { isDone: false }, today);

    expect(firstCard(reopened).task).toMatchObject({ status: "open", closedDate: null });
  });
});

describe("TaskPlanService: o cartão que nasce", () => {
  it("sem título da IA, usa o texto do pedido, e nasce marcado", () => {
    const card = firstCard(planOf(drafted({ sourceText: "  ligar para a dentista " })));

    expect(card).toMatchObject({
      title: "ligar para a dentista",
      sourceText: "ligar para a dentista",
      isMarked: true,
      problem: null,
    });
  });

  it("usa o título curto da IA e guarda o que a pessoa disse", () => {
    const card = firstCard(
      planOf(
        drafted({ sourceText: "preciso ligar pra dentista", title: " Ligar para a dentista " }),
      ),
    );

    expect(card).toMatchObject({
      title: "Ligar para a dentista",
      sourceText: "preciso ligar pra dentista",
    });
  });

  it("ajustar o título não muda o que a pessoa disse", () => {
    const plan = taskPlanService.change(
      planOf(drafted({ sourceText: "dentista sexta", title: "Ir ao dentista" })),
      "task-1",
      { title: "Dentista da Ana" },
      today,
    );

    expect(firstCard(plan)).toMatchObject({
      title: "Dentista da Ana",
      sourceText: "dentista sexta",
    });
  });

  it("o prazo sai dos dias que a IA contou; sem eles, não há prazo", () => {
    expect(firstCard(planOf(drafted({ days: 1 })))).toMatchObject({ dueDate: "2026-12-03" });
    expect(firstCard(planOf(drafted()))).toMatchObject({ dueDate: "", dueTime: "" });
  });

  it("só a hora vale hoje", () => {
    expect(firstCard(planOf(drafted({ time: "20:30" })))).toMatchObject({
      dueDate: "2026-12-02",
      dueTime: "20:30",
    });
  });

  it("uma hora que não existe é ignorada, e o dia fica", () => {
    expect(firstCard(planOf(drafted({ days: 1, time: "25:00" })))).toMatchObject({
      dueDate: "2026-12-03",
      dueTime: "",
      isMarked: true,
    });
  });

  it("traz o valor e o sentido; sem sentido, é a pagar", () => {
    expect(firstCard(planOf(drafted({ amountInCents: 12050, direction: "income" })))).toMatchObject(
      { amountText: "120,50", direction: "income" },
    );
    expect(firstCard(planOf(drafted({ amountInCents: 9000 })))).toMatchObject({
      amountText: "90,00",
      direction: "expense",
    });
  });

  it("uma frase sem texto não vira cartão marcado: falta o título", () => {
    expect(firstCard(planOf(drafted({ sourceText: "  " })))).toMatchObject({
      isMarked: false,
      problem: "title-required",
    });
  });

  it("acrescentar não mexe nos cartões que já estavam", () => {
    const plan = taskPlanService.add(
      planOf(drafted()),
      [drafted({ id: "task-2", sourceText: "outra" })],
      today,
    );

    expect(taskPlanService.evaluatedCards(plan, today).map((card) => card.id)).toEqual([
      "task-1",
      "task-2",
    ]);
    expect(plan).toHaveLength(2);
  });
});

describe("TaskPlanService: marcar e ajustar", () => {
  it("desmarcar e marcar de novo", () => {
    const unmarked = taskPlanService.toggle(planOf(drafted()), "task-1", today);
    expect(taskPlanService.markedCount(unmarked)).toBe(0);

    const again = taskPlanService.toggle(unmarked, "task-1", today);
    expect(taskPlanService.markedCount(again)).toBe(1);
  });

  it("um cartão com problema não pode ser marcado", () => {
    const blocked = planOf(drafted({ sourceText: "" }));

    const toggled = taskPlanService.toggle(blocked, "task-1", today);

    expect(taskPlanService.markedCount(toggled)).toBe(0);
  });

  it("resolver o problema marca o cartão", () => {
    const fixed = taskPlanService.change(
      planOf(drafted({ sourceText: "" })),
      "task-1",
      { title: "Pagar a luz" },
      today,
    );

    expect(firstCard(fixed)).toMatchObject({ title: "Pagar a luz", isMarked: true, problem: null });
  });

  it("criar um problema desmarca o cartão", () => {
    const broken = taskPlanService.change(planOf(drafted()), "task-1", { title: " " }, today);

    expect(firstCard(broken)).toMatchObject({ isMarked: false, problem: "title-required" });
  });

  it("quem desmarcou à mão continua desmarcado depois de um ajuste que não muda o resultado", () => {
    const unmarked = taskPlanService.toggle(planOf(drafted()), "task-1", today);

    const plan = taskPlanService.change(unmarked, "task-1", { priority: "high" }, today);

    expect(firstCard(plan)).toMatchObject({ priority: "high", isMarked: false });
  });

  it("apagar o prazo apaga o horário, como no formulário", () => {
    const plan = taskPlanService.change(
      planOf(drafted({ days: 1, time: "09:00" })),
      "task-1",
      { dueDate: "" },
      today,
    );

    expect(firstCard(plan)).toMatchObject({ dueDate: "", dueTime: "", problem: null });
  });

  it("sem prazo, um horário digitado é apagado", () => {
    const plan = taskPlanService.change(planOf(drafted()), "task-1", { dueTime: "09:00" }, today);

    expect(firstCard(plan)).toMatchObject({ dueTime: "", problem: null, isMarked: true });
  });

  it("um valor que não é número é um problema", () => {
    const plan = taskPlanService.change(
      planOf(drafted()),
      "task-1",
      { amountText: "muito" },
      today,
    );

    expect(firstCard(plan)).toMatchObject({ problem: "amount-not-a-number", isMarked: false });
  });

  it("mexer em outro cartão não muda este", () => {
    const plan = taskPlanService.change(
      planOf(drafted(), drafted({ id: "task-2" })),
      "task-2",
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
      drafted({ id: "task-2" }),
      drafted({ id: "task-3", amountInCents: 150 }),
    );

    const plan = taskPlanService.toggle(born, "task-3", today);

    expect(taskPlanService.amountsInCents(plan)).toEqual([8000, 150]);
  });
});

describe("TaskPlanService: o que vai para a gravação", () => {
  it("só os marcados, já no formato que o service grava", () => {
    const born = planOf(
      drafted({ days: 1, time: "09:00", amountInCents: 12000, direction: "expense" }),
      drafted({ id: "task-2", sourceText: "não vou gravar" }),
    );

    const plan = taskPlanService.toggle(born, "task-2", today);

    expect(taskPlanService.confirmedTasks(plan, today)).toEqual([
      {
        id: "task-1",
        title: "ligar para a dentista",
        priority: "medium",
        dueDate: "2026-12-03",
        dueTime: "09:00",
        status: "open",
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
    const plan = taskPlanService.toggle(planOf(drafted()), "task-1", today);

    expect(taskPlanService.confirmedTasks(plan, today)).toEqual([]);
  });
});
