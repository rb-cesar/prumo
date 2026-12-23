import { describe, expect, it } from "vitest";
import { makeEdge, makeNode } from "../testing/flow-builders.ts";
import { argumentNamesOf, demandAfter, link, problemOf, rehearsalOf } from "./diagram.ts";
import { type FlowDiagram, flowDiagramSchema } from "./flow.ts";

/** Tarefa fechada → script → criar tarefa com valor. */
const withScript = (sampleOutput: Record<string, string | number> | null): FlowDiagram => ({
  nodes: [
    makeNode("in", "task-closed"),
    makeNode("js", "script", { body: "", sampleOutput }),
    makeNode("out", "create-task", { hasReceivedMoney: true }),
  ],
  edges: [makeEdge("in", "js"), makeEdge("js", "out")],
});

describe("link", () => {
  const diagram: FlowDiagram = {
    nodes: [
      makeNode("in", "task-closed"),
      makeNode("a", "wait"),
      makeNode("b", "wait"),
      makeNode("out", "notify"),
    ],
    edges: [makeEdge("in", "a"), makeEdge("a", "b")],
  };

  it("liga dois blocos", () => {
    const outcome = link(diagram, makeEdge("b", "out"));

    expect(outcome.ok && outcome.diagram.edges).toHaveLength(3);
  });

  it("não repete uma ligação que já existe", () => {
    expect(link(diagram, makeEdge("a", "b"))).toEqual({ ok: true, diagram });
  });

  it.each([
    ["um bloco nele mesmo", makeEdge("a", "a"), "same-block"],
    ["algo numa entrada", makeEdge("a", "in"), "input-starts-flow"],
    ["uma saída em outro bloco", makeEdge("out", "a"), "output-ends-path"],
    ["uma volta", makeEdge("b", "a"), "flow-would-loop"],
  ])("recusa ligar %s", (_name, edge, reason) => {
    expect(link(diagram, edge)).toEqual({ ok: false, reason });
  });
});

describe("problemOf", () => {
  const input = makeNode("in", "task-closed");
  const daily = makeNode("in", "daily");
  const joined = [makeEdge("in", "out")];

  it("aceita um diagrama completo", () => {
    expect(problemOf({ nodes: [input, makeNode("out", "notify")], edges: joined })).toBeNull();
  });

  it.each([
    ["não há entrada", { nodes: [makeNode("out", "notify")], edges: [] }, "no-input", null],
    ["não há saída", { nodes: [input], edges: [] }, "no-output", null],
    [
      "sobra um bloco solto",
      { nodes: [input, makeNode("out", "notify"), makeNode("x", "wait")], edges: joined },
      "loose-block",
      "x",
    ],
    [
      "falta escrever o texto",
      { nodes: [input, makeNode("out", "notify", { text: " " })], edges: joined },
      "missing-text",
      "out",
    ],
    [
      "o relógio não traz uma tarefa para mudar o prazo",
      { nodes: [daily, makeNode("out", "change-due-date")], edges: joined },
      "needs-task",
      "out",
    ],
    [
      "o relógio não traz o título",
      { nodes: [daily, makeNode("out", "notify")], edges: joined },
      "missing-data",
      "out",
    ],
  ])("acusa quando %s", (_name, diagram, reason, nodeId) => {
    expect(problemOf(diagram)).toEqual({ reason, nodeId });
  });

  it("acusa o script que ainda não funciona", () => {
    expect(problemOf(withScript(null))).toEqual({ reason: "script-incomplete", nodeId: "js" });
  });

  it("acusa o script que não entrega tudo o que o próximo espera", () => {
    const diagram = withScript({ titulo: "Tinta", valor: "240", tipo: "despesa" });

    expect(problemOf(diagram)?.reason).toBe("script-incomplete");
  });

  it("aceita o script que entrega tudo", () => {
    expect(problemOf(withScript({ titulo: "Tinta", valor: 264, tipo: "despesa" }))).toBeNull();
  });
});

describe("dados que passam", () => {
  it("dá ao script os nomes que vêm da entrada", () => {
    expect(argumentNamesOf(withScript(null), "js")).toEqual([
      "titulo",
      "valor",
      "tipo",
      "prazo",
      "hora",
      "prioridade",
      "milestone",
    ]);
  });

  it("pede ao script o que os blocos depois da decisão esperam", () => {
    const diagram: FlowDiagram = {
      nodes: [
        makeNode("js", "script"),
        makeNode("if", "condition", { test: "overdue" }),
        makeNode("out", "notify"),
      ],
      edges: [makeEdge("js", "if"), makeEdge("if", "out", "yes")],
    };

    const { fields } = demandAfter(diagram, "js");

    expect(fields.map((field) => field.name)).toEqual(["prazo", "titulo"]);
  });

  it("ensaia pelo caminho do sim", () => {
    const diagram: FlowDiagram = {
      nodes: ["in", "if", "yes", "no"].map((id) =>
        makeNode(id, id === "in" ? "task-closed" : id === "if" ? "condition" : "notify"),
      ),
      edges: [makeEdge("in", "if"), makeEdge("if", "yes", "yes"), makeEdge("if", "no", "no")],
    };

    expect(rehearsalOf(diagram)).toEqual([["in"], ["if"], ["yes"]]);
  });
});

describe("flowDiagramSchema", () => {
  it("recusa um bloco que não existe", () => {
    const node = { ...makeNode("a", "wait"), type: "teleport" };

    expect(flowDiagramSchema.safeParse({ nodes: [node], edges: [] }).success).toBe(false);
  });

  it("recusa um ajuste fora do formato do bloco", () => {
    const node = makeNode("a", "daily", { time: "25:00" });

    expect(flowDiagramSchema.safeParse({ nodes: [node], edges: [] }).success).toBe(false);
  });
});
