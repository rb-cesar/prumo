import { describe, expect, it } from "vitest";
import type { DraftedTask, TaskPlan } from "../../../../schemas/task-plan.schema";
import { TaskPlanService } from "../../../../services/task-plan.service";
import { TaskCards } from "./task-cards";

const taskPlanService = new TaskPlanService();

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

function viewOf(plan: TaskPlan) {
  const [view] = new TaskCards(plan).toViews(today);
  if (view === undefined) throw new Error("o plano está vazio");
  return view;
}

const planWith = (change: Partial<DraftedTask> = {}) =>
  taskPlanService.add([], [drafted(change)], today);

describe("TaskCards", () => {
  it("a tarefa já feita diz isso no detalhe", () => {
    const view = viewOf(planWith({ done: true, days: -1 }));

    expect(view.isDone).toBe(true);
    expect(view.fields.isDone).toBe(true);
    expect(view.detailText).toBe("Já feita · Ontem · Ciclo 29 nov a 5 dez");
    expect(view.backlogNoteText).toBeNull();
    expect(viewOf(planWith()).isDone).toBe(false);
  });

  it("mostra o que a pessoa disse só quando o título da IA é outro", () => {
    expect(viewOf(planWith()).sourceText).toBeNull();
    expect(
      viewOf(planWith({ sourceText: "preciso ligar pra dentista", title: "Ligar para a dentista" }))
        .sourceText,
    ).toBe("preciso ligar pra dentista");
  });

  it("diz o prazo, com a hora, e o lugar", () => {
    expect(viewOf(planWith({ time: "20:30" })).detailText).toBe(
      "Hoje · 20:30 · Ciclo 29 nov a 5 dez",
    );
    expect(viewOf(planWith({ days: 1 })).detailText).toBe("Amanhã · Ciclo 29 nov a 5 dez");
  });

  it("sem prazo, diz que não há e que vai para o backlog", () => {
    expect(viewOf(planWith()).detailText).toBe("Sem prazo · Backlog");
  });

  it("mostra o valor formatado, ou nada quando não há", () => {
    expect(viewOf(planWith({ amountInCents: 12050 })).formattedAmount).toBe("R$ 120,50");
    expect(viewOf(planWith()).formattedAmount).toBeNull();
  });

  it("no backlog, traz a nota informativa; no ciclo, não", () => {
    expect(viewOf(planWith()).backlogNoteText).toBe(
      "Vai para o backlog e não aparece em Hoje até você puxá-la para o ciclo.",
    );
    expect(viewOf(planWith({ days: 1 })).backlogNoteText).toBeNull();
  });

  it("a nota some quando a pessoa troca para o ciclo, e volta se trocar de novo", () => {
    const toCycle = taskPlanService.change(planWith(), "task-1", { placement: "cycle" }, today);
    expect(viewOf(toCycle).backlogNoteText).toBeNull();
    expect(
      viewOf(taskPlanService.change(toCycle, "task-1", { placement: "backlog" }, today))
        .backlogNoteText,
    ).not.toBeNull();
  });

  it("a nota não desmarca nem bloqueia o cartão", () => {
    expect(viewOf(planWith())).toMatchObject({ isMarked: true, isBlocked: false });
  });

  it("sem título, o cartão se chama 'Tarefa' e diz o que falta", () => {
    expect(viewOf(planWith({ sourceText: " " }))).toMatchObject({
      title: "Tarefa",
      isBlocked: true,
      isMarked: false,
      blockingText: "Falta resolver: escreva o que precisa ser feito.",
    });
  });

  it("um valor que não é número é dito com as palavras do formulário", () => {
    const plan = taskPlanService.change(planWith(), "task-1", { amountText: "muito" }, today);

    expect(viewOf(plan).blockingText).toBe("Falta resolver: o valor não parece certo.");
  });

  it("os campos saem como estão, para os controles do cartão", () => {
    expect(viewOf(planWith({ days: 1, time: "09:00" })).fields).toEqual({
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
