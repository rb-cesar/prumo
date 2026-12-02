import { describe, expect, it } from "vitest";
import { type DraftedTask, TaskPlan } from "./task-plan";

/** Uma quarta-feira; o ciclo dela vai de 29/11 a 5/12. */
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
  return TaskPlan.empty().add(tasks, today);
}

function firstCard(plan: TaskPlan) {
  const [card] = plan.evaluatedCards(today);
  if (card === undefined) throw new Error("o plano está vazio");
  return card;
}

describe("TaskPlan: tarefa que já foi feita", () => {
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
    expect(card.task?.stage).toBe("done");
    expect(card.task?.doneDate).toBe(today);
  });

  it("sem dia, fica sem prazo e continua concluída no ciclo de hoje", () => {
    const card = firstCard(planOf(drafted({ done: true })));

    expect(card).toMatchObject({ isDone: true, dueDate: "", placement: "cycle" });
  });

  it("leva ao que se grava: concluída, no ciclo", () => {
    const [confirmed] = planOf(drafted({ done: true, days: 30 })).confirmedTasks(today);

    expect(confirmed).toMatchObject({ done: true, placement: "cycle" });
  });

  it("marcar como já feita puxa para o ciclo; desmarcar deixa onde está", () => {
    const plan = planOf(drafted({ days: 30 }));
    expect(firstCard(plan).placement).toBe("backlog");

    const done = plan.change("task-1", { isDone: true }, today);
    expect(firstCard(done)).toMatchObject({ isDone: true, placement: "cycle" });

    const reopened = done.change("task-1", { isDone: false }, today);
    expect(firstCard(reopened)).toMatchObject({ isDone: false, placement: "cycle" });
    expect(firstCard(reopened).task?.stage).toBe("todo");
  });
});

describe("TaskPlan: o cartão que nasce", () => {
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
    const plan = planOf(drafted({ sourceText: "dentista sexta", title: "Ir ao dentista" })).change(
      "task-1",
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
    const plan = planOf(drafted()).add([drafted({ id: "task-2", sourceText: "outra" })], today);

    expect(plan.evaluatedCards(today).map((card) => card.id)).toEqual(["task-1", "task-2"]);
    expect(plan.size).toBe(2);
  });
});

describe("TaskPlan: marcar e ajustar", () => {
  it("desmarcar e marcar de novo", () => {
    const unmarked = planOf(drafted()).toggle("task-1", today);
    expect(unmarked.markedCount).toBe(0);

    expect(unmarked.toggle("task-1", today).markedCount).toBe(1);
  });

  it("um cartão com problema não pode ser marcado", () => {
    const blocked = planOf(drafted({ sourceText: "" }));

    expect(blocked.toggle("task-1", today).markedCount).toBe(0);
  });

  it("resolver o problema marca o cartão", () => {
    const fixed = planOf(drafted({ sourceText: "" })).change(
      "task-1",
      { title: "Pagar a luz" },
      today,
    );

    expect(firstCard(fixed)).toMatchObject({ title: "Pagar a luz", isMarked: true, problem: null });
  });

  it("criar um problema desmarca o cartão", () => {
    const broken = planOf(drafted()).change("task-1", { title: " " }, today);

    expect(firstCard(broken)).toMatchObject({ isMarked: false, problem: "title-required" });
  });

  it("quem desmarcou à mão continua desmarcado depois de um ajuste que não muda o resultado", () => {
    const plan = planOf(drafted())
      .toggle("task-1", today)
      .change("task-1", { priority: "high" }, today);

    expect(firstCard(plan)).toMatchObject({ priority: "high", isMarked: false });
  });

  it("apagar o prazo apaga o horário, como no formulário", () => {
    const plan = planOf(drafted({ days: 1, time: "09:00" })).change(
      "task-1",
      { dueDate: "" },
      today,
    );

    expect(firstCard(plan)).toMatchObject({ dueDate: "", dueTime: "", problem: null });
  });

  it("sem prazo, um horário digitado é apagado", () => {
    const plan = planOf(drafted()).change("task-1", { dueTime: "09:00" }, today);

    expect(firstCard(plan)).toMatchObject({ dueTime: "", problem: null, isMarked: true });
  });

  it("trocar o lugar mantém o que a pessoa escolheu", () => {
    const plan = planOf(drafted({ days: 1 })).change("task-1", { placement: "backlog" }, today);

    expect(firstCard(plan).placement).toBe("backlog");
  });

  it("um valor que não é número é um problema", () => {
    const plan = planOf(drafted()).change("task-1", { amountText: "muito" }, today);

    expect(firstCard(plan)).toMatchObject({ problem: "amount-not-a-number", isMarked: false });
  });

  it("mexer em outro cartão não muda este", () => {
    const plan = planOf(drafted(), drafted({ id: "task-2" })).change(
      "task-2",
      { title: "Outra" },
      today,
    );

    expect(plan.evaluatedCards(today)[0]).toMatchObject({ title: "ligar para a dentista" });
  });
});

describe("TaskPlan: os valores", () => {
  it("lista o valor de cada cartão que tem um, marcado ou não", () => {
    const plan = planOf(
      drafted({ amountInCents: 8000 }),
      drafted({ id: "task-2" }),
      drafted({ id: "task-3", amountInCents: 150 }),
    ).toggle("task-3", today);

    expect(plan.amountsInCents()).toEqual([8000, 150]);
  });
});

describe("TaskPlan: o que vai para a gravação", () => {
  it("só os marcados, já no formato da action", () => {
    const plan = planOf(
      drafted({ days: 1, time: "09:00", amountInCents: 12000, direction: "expense" }),
      drafted({ id: "task-2", sourceText: "não vou gravar" }),
    ).toggle("task-2", today);

    expect(plan.confirmedTasks(today)).toEqual([
      {
        id: "task-1",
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
    expect(planOf(drafted()).confirmedTasks(today)).toMatchObject([{ money: null, dueDate: null }]);
  });

  it("nada marcado, nada para gravar", () => {
    expect(planOf(drafted()).toggle("task-1", today).confirmedTasks(today)).toEqual([]);
  });
});
