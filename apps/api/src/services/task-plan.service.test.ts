import type { TaskPlan } from "@prumo/shared/schemas/chat.schema";
import { describe, expect, it } from "vitest";
import { AgendaService } from "./agenda.service.ts";
import { CycleService } from "./cycle.service.ts";
import { DueMomentService } from "./due-moment.service.ts";
import { type DraftedTask, TaskPlanService } from "./task-plan.service.ts";

const cycleService = new CycleService();
const taskPlanService = new TaskPlanService(
  cycleService,
  new DueMomentService(cycleService),
  new AgendaService(),
);

/** Uma quarta-feira; o ciclo dela vai de 29/11 a 5/12. */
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
  it("nasce marcada, concluída e no ciclo, com o dia em que aconteceu", () => {
    const plan = planOf(drafted({ sourceText: "joguei LOL ontem", done: true, days: -1 }));
    const card = firstCard(plan);

    expect(card).toMatchObject({
      isDone: true,
      isMarked: true,
      placement: "cycle",
      dueDate: "2026-12-01",
      problem: null,
    });
    expect(taskPlanService.confirmedTasks(plan, today)).toMatchObject([{ done: true }]);
  });

  it("sem dia, fica sem prazo e continua concluída no ciclo de hoje", () => {
    const card = firstCard(planOf(drafted({ done: true })));

    expect(card).toMatchObject({ isDone: true, dueDate: "", placement: "cycle" });
  });

  it("leva ao que se grava: concluída, no ciclo", () => {
    const plan = planOf(drafted({ done: true, days: 30 }));

    const [confirmed] = taskPlanService.confirmedTasks(plan, today);

    expect(confirmed).toMatchObject({ done: true, placement: "cycle" });
  });

  it("marcar como já feita puxa para o ciclo; desmarcar deixa onde está", () => {
    const plan = planOf(drafted({ days: 30 }));
    expect(firstCard(plan).placement).toBe("backlog");

    const done = taskPlanService.change(plan, taskId(1), { isDone: true }, today);
    expect(firstCard(done)).toMatchObject({ isDone: true, placement: "cycle" });

    const reopened = taskPlanService.change(done, taskId(1), { isDone: false }, today);
    expect(firstCard(reopened)).toMatchObject({ isDone: false, placement: "cycle" });
    expect(taskPlanService.confirmedTasks(reopened, today)).toMatchObject([{ done: false }]);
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
      taskId(1),
      { title: "Dentista da Ana" },
      today,
    );

    expect(firstCard(plan)).toMatchObject({
      title: "Dentista da Ana",
      sourceText: "dentista sexta",
    });
  });

  it("sem prazo, vai para o backlog", () => {
    expect(firstCard(planOf(drafted()))).toMatchObject({
      dueDate: "",
      dueTime: "",
      placement: "backlog",
    });
  });

  it("com prazo dentro do ciclo, vai para o ciclo", () => {
    expect(firstCard(planOf(drafted({ days: 1 })))).toMatchObject({
      dueDate: "2026-12-03",
      placement: "cycle",
    });
  });

  it("com prazo depois do ciclo, vai para o backlog", () => {
    expect(firstCard(planOf(drafted({ days: 10 })))).toMatchObject({
      dueDate: "2026-12-12",
      placement: "backlog",
    });
  });

  it("só a hora vale hoje", () => {
    expect(firstCard(planOf(drafted({ time: "20:30" })))).toMatchObject({
      dueDate: "2026-12-02",
      dueTime: "20:30",
      placement: "cycle",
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
      [drafted({ id: taskId(2), sourceText: "outra" })],
      today,
    );

    expect(taskPlanService.evaluatedCards(plan, today).map((card) => card.id)).toEqual([
      taskId(1),
      taskId(2),
    ]);
    expect(plan).toHaveLength(2);
  });
});

describe("TaskPlanService: marcar e ajustar", () => {
  it("desmarcar e marcar de novo", () => {
    const unmarked = taskPlanService.toggle(planOf(drafted()), taskId(1), today);
    expect(taskPlanService.markedCount(unmarked)).toBe(0);

    const again = taskPlanService.toggle(unmarked, taskId(1), today);
    expect(taskPlanService.markedCount(again)).toBe(1);
  });

  it("um cartão com problema não pode ser marcado", () => {
    const blocked = planOf(drafted({ sourceText: "" }));

    const toggled = taskPlanService.toggle(blocked, taskId(1), today);

    expect(taskPlanService.markedCount(toggled)).toBe(0);
  });

  it("resolver o problema marca o cartão", () => {
    const fixed = taskPlanService.change(
      planOf(drafted({ sourceText: "" })),
      taskId(1),
      { title: "Pagar a luz" },
      today,
    );

    expect(firstCard(fixed)).toMatchObject({ title: "Pagar a luz", isMarked: true, problem: null });
  });

  it("criar um problema desmarca o cartão", () => {
    const broken = taskPlanService.change(planOf(drafted()), taskId(1), { title: " " }, today);

    expect(firstCard(broken)).toMatchObject({ isMarked: false, problem: "title-required" });
  });

  it("quem desmarcou à mão continua desmarcado depois de um ajuste que não muda o resultado", () => {
    const unmarked = taskPlanService.toggle(planOf(drafted()), taskId(1), today);

    const plan = taskPlanService.change(unmarked, taskId(1), { priority: "high" }, today);

    expect(firstCard(plan)).toMatchObject({ priority: "high", isMarked: false });
  });

  it("apagar o prazo apaga o horário, como no formulário", () => {
    const plan = taskPlanService.change(
      planOf(drafted({ days: 1, time: "09:00" })),
      taskId(1),
      { dueDate: "" },
      today,
    );

    expect(firstCard(plan)).toMatchObject({ dueDate: "", dueTime: "", problem: null });
  });

  it("sem prazo, um horário digitado é apagado", () => {
    const plan = taskPlanService.change(planOf(drafted()), taskId(1), { dueTime: "09:00" }, today);

    expect(firstCard(plan)).toMatchObject({ dueTime: "", problem: null, isMarked: true });
  });

  it("trocar o lugar mantém o que a pessoa escolheu", () => {
    const plan = taskPlanService.change(
      planOf(drafted({ days: 1 })),
      taskId(1),
      { placement: "backlog" },
      today,
    );

    expect(firstCard(plan).placement).toBe("backlog");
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
        placement: "cycle",
        done: false,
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

describe("TaskPlanService: o que o cartão sabe do prazo", () => {
  const checked = (change: { dueDate?: string; placement?: "cycle" | "backlog" }) => {
    const born = planOf(drafted());
    return firstCard(taskPlanService.change(born, taskId(1), change, today));
  };

  it("sem prazo ou com prazo longe, não aparece em Hoje por causa dele", () => {
    expect(checked({ dueDate: "" }).isDueSoon).toBe(false);
    expect(checked({ dueDate: "2026-12-10" }).isDueSoon).toBe(false);
    expect(checked({ dueDate: "2027-01-15" }).isDueSoon).toBe(false);
  });

  it("com prazo dentro de 7 dias ou vencido, aparece", () => {
    expect(checked({ dueDate: "2026-12-09" }).isDueSoon).toBe(true);
    expect(checked({ dueDate: "2026-11-20" }).isDueSoon).toBe(true);
  });

  it("diz o ciclo em que a tarefa entra", () => {
    expect(checked({}).cycleLabel).toBe("29 nov a 5 dez");
  });
});
