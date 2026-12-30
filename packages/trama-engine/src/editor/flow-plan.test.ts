import { describe, expect, it } from "vitest";
import { problemOf } from "../model/diagram.ts";
import { buildPlan, type FlowPlan, planGuide } from "./flow-plan.ts";

const directory = {
  calendars: [
    { id: "c1", name: "Trabalho" },
    { id: "c2", name: "Casa" },
  ],
  spreadsheets: [{ id: "s1", name: "Gastos" }],
  repositories: ["dona/app"],
  tasks: [{ id: "t1", name: "Aluguel" }],
  milestones: [],
};

const friday: FlowPlan = {
  name: "Contas na agenda",
  trigger: { action: "schedule-trigger:start", params: { time: "18:00", weekdays: ["sexta"] } },
  steps: [
    { action: "task-action:list", params: { filter: { money: "expense" } } },
    {
      action: "calendar-action:create",
      params: {
        calendar: "trabalho",
        title: "Pagar {titulo}",
        day: "{prazo}",
        time: "9:00",
        isAllDay: "false",
      },
    },
  ],
};

const problemsOf = (plan: FlowPlan) => {
  const built = buildPlan(plan, directory);
  return built.ok ? [] : built.problems;
};

describe("um fluxo pedido por texto", () => {
  it("vira um diagrama pronto para ligar e uma lista que se lê", () => {
    const built = buildPlan(friday, directory);
    if (!built.ok) throw new Error(built.problems.join(" "));

    expect(problemOf(built.diagram)).toBeNull();
    expect(built.lines.map((line) => line.title)).toEqual([
      "Toda sex, 18:00",
      "Buscar tarefas",
      "Criar evento",
    ]);
    expect(built.lines[2]?.detail).toEqual([
      "Agenda: Trabalho",
      "Nome: Pagar {titulo}",
      "Dia: {prazo}",
      "Hora: 09:00",
      "Em cada item de tarefas",
    ]);
  });

  it("pergunta o que falta e diz o que há", () => {
    const [, create] = friday.steps as [unknown, FlowPlan["steps"][number]];
    const plan = {
      ...friday,
      steps: [{ ...create, params: { calendar: "Praia", title: "x", day: "amanhã" } }],
    };

    expect(problemsOf(plan)).toEqual([
      'Agenda: não achei "Praia". Há: Trabalho, Casa.',
      'Dia: "amanhã" não é uma data como 25/01/2027.',
      "Criar evento: falta hora.",
    ]);
  });

  it("avisa quando um dado não chega ao passo", () => {
    const plan: FlowPlan = {
      name: "x",
      trigger: { action: "manual-trigger:start" },
      steps: [{ action: "task-action:create", params: { title: "{assunto}" } }],
    };

    expect(problemsOf(plan).join(" ")).toContain("não chega o dado {assunto}");
  });

  it("separa os passos do Se em dois caminhos", () => {
    const built = buildPlan(
      {
        name: "Contas altas",
        trigger: {
          action: "task-trigger:start",
          params: { taskId: "aluguel", event: "completed" },
        },
        steps: [
          {
            action: "condition:condition",
            params: { field: "valor", comparison: "greater", operand: 100 },
          },
          { action: "task-action:create", params: { title: "Conferir" }, branch: "sim" },
          { action: "task-action:create", params: { title: "Arquivar" }, branch: "nao" },
        ],
      },
      directory,
    );
    if (!built.ok) throw new Error(built.problems.join(" "));

    expect(built.diagram.edges.map((edge) => edge.port)).toEqual(["out", "yes", "no"]);
  });

  it("o guia traz as ações e deixa o código de fora", () => {
    expect(planGuide()).toContain("calendar-action:create");
    expect(planGuide()).not.toContain("node:code");
  });
});
