import { describe, expect, it } from "vitest";
import type { EvaluatedTaskCard } from "@/controllers/chat.controller";
import { taskCardViews } from "./task-cards";

/** Uma quarta-feira; o ciclo dela vai de 29/11 a 5/12. */
const today = "2026-12-02";

const task: NonNullable<EvaluatedTaskCard["task"]> = {
  id: "task-1",
  title: "ligar para a dentista",
  stage: "todo",
  priority: "medium",
  dueDate: null,
  dueTime: null,
  cycleStart: null,
  money: null,
  doneDate: null,
};

function evaluated(change: Partial<EvaluatedTaskCard> = {}): EvaluatedTaskCard {
  return {
    id: "task-1",
    sourceText: "ligar para a dentista",
    title: "ligar para a dentista",
    dueDate: "",
    dueTime: "",
    priority: "medium",
    placement: "backlog",
    isDone: false,
    amountText: "",
    direction: "expense",
    isMarked: true,
    problem: null,
    task,
    isDueSoon: false,
    cycleLabel: "29 nov a 5 dez",
    ...change,
  };
}

function viewOf(change: Partial<EvaluatedTaskCard> = {}) {
  const [view] = taskCardViews([evaluated(change)], today);
  if (view === undefined) throw new Error("não há cartão");
  return view;
}

const dueOn = (dueDate: string, dueTime: string | null = null): Partial<EvaluatedTaskCard> => ({
  dueDate,
  dueTime: dueTime ?? "",
  placement: "cycle",
  task: { ...task, dueDate, dueTime },
});

describe("taskCardViews", () => {
  it("a tarefa já feita diz isso no detalhe", () => {
    const view = viewOf({
      isDone: true,
      placement: "cycle",
      task: { ...task, stage: "done", dueDate: "2026-12-01", doneDate: today },
    });

    expect(view.isDone).toBe(true);
    expect(view.fields.isDone).toBe(true);
    expect(view.detailText).toBe("Já feita · Ontem · Ciclo 29 nov a 5 dez");
    expect(view.backlogNoteText).toBeNull();
    expect(viewOf().isDone).toBe(false);
  });

  it("mostra o que a pessoa disse só quando o título da IA é outro", () => {
    expect(viewOf().sourceText).toBeNull();
    expect(
      viewOf({ sourceText: "preciso ligar pra dentista", title: "Ligar para a dentista" })
        .sourceText,
    ).toBe("preciso ligar pra dentista");
  });

  it("diz o prazo, com a hora, e o lugar", () => {
    expect(viewOf(dueOn(today, "20:30")).detailText).toBe("Hoje · 20:30 · Ciclo 29 nov a 5 dez");
    expect(viewOf(dueOn("2026-12-03")).detailText).toBe("Amanhã · Ciclo 29 nov a 5 dez");
  });

  it("sem prazo, diz que não há e que vai para o backlog", () => {
    expect(viewOf().detailText).toBe("Sem prazo · Backlog");
  });

  it("mostra o valor formatado, ou nada quando não há", () => {
    const money = { amountInCents: 12050, direction: "expense", envelopeId: null } as const;

    expect(viewOf({ task: { ...task, money } }).formattedAmount).toBe("R$ 120,50");
    expect(viewOf().formattedAmount).toBeNull();
  });

  it("no backlog, traz a nota, que não desmarca nem bloqueia o cartão", () => {
    expect(viewOf()).toMatchObject({
      backlogNoteText: "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.",
      isMarked: true,
      isBlocked: false,
    });
    expect(viewOf({ placement: "cycle" }).backlogNoteText).toBeNull();
  });

  it("sem título, o cartão se chama 'Tarefa' e diz o que falta", () => {
    const view = viewOf({ title: " ", problem: "title-required", task: null, isMarked: false });

    expect(view).toMatchObject({
      title: "Tarefa",
      isBlocked: true,
      blockingText: "Falta resolver: escreva o que precisa ser feito.",
    });
  });

  it("um valor que não é número é dito com as palavras do formulário", () => {
    const view = viewOf({ problem: "amount-not-a-number", task: null, amountText: "muito" });

    expect(view.blockingText).toBe("Falta resolver: o valor não parece certo.");
  });

  it("os campos saem como estão, para os controles do cartão", () => {
    expect(viewOf(dueOn("2026-12-03", "09:00")).fields).toEqual({
      title: "ligar para a dentista",
      dueDate: "2026-12-03",
      dueTime: "09:00",
      priority: "medium",
      placement: "cycle",
      isDone: false,
      amountText: "",
      direction: "expense",
    });
  });
});
