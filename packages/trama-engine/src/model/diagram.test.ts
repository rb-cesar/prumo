import { describe, expect, it } from "vitest";
import { makeEdge, makeMilestoneTrigger, makeNode, makeNotice } from "../testing/flow-builders.ts";
import { argumentNamesOf, link, problemOf, rehearsalOf } from "./diagram.ts";
import { type FlowDiagram, flowDiagramSchema } from "./flow.ts";

/** Tarefa fechada → Node → criar tarefa com valor. */
const withNode = (sampleOutput: Record<string, string | number> | null): FlowDiagram => ({
  nodes: [
    makeMilestoneTrigger("in", "closed"),
    makeNode("js", "node", {
      inputs: [{ name: "titulo", kind: "text", example: "Tinta" }],
      outputs: [
        { name: "titulo", kind: "text" },
        { name: "valor", kind: "number" },
        { name: "tipo", kind: "text" },
      ],
      sampleOutput,
    }),
    makeNode("out", "milestone-action", {
      milestoneId: "quarto",
      title: { from: "field", name: "titulo" },
      amount: { from: "field", name: "valor" },
    }),
  ],
  edges: [makeEdge("in", "js"), makeEdge("js", "out")],
});

const codeless = (id: string) => makeNode(id, "node");

describe("link", () => {
  const diagram: FlowDiagram = {
    nodes: [makeMilestoneTrigger("in", "closed"), codeless("a"), codeless("b"), makeNotice("out")],
    edges: [makeEdge("in", "a"), makeEdge("a", "b")],
  };

  it("liga dois blocos", () => {
    const outcome = link(diagram, makeEdge("b", "out"));

    expect(outcome.ok && outcome.diagram.edges).toHaveLength(3);
  });

  it("segue o fluxo depois de uma Action", () => {
    const outcome = link({ ...diagram, edges: [] }, makeEdge("out", "a"));

    expect(outcome.ok).toBe(true);
  });

  it("não repete uma ligação que já existe", () => {
    expect(link(diagram, makeEdge("a", "b"))).toEqual({ ok: true, diagram });
  });

  it.each([
    ["um bloco nele mesmo", makeEdge("a", "a"), "same-block"],
    ["algo numa entrada", makeEdge("a", "in"), "input-starts-flow"],
    ["uma volta", makeEdge("b", "a"), "flow-would-loop"],
  ])("recusa ligar %s", (_name, edge, reason) => {
    expect(link(diagram, edge)).toEqual({ ok: false, reason });
  });
});

describe("problemOf", () => {
  const input = makeMilestoneTrigger("in", "closed");
  const daily = makeNode("in", "schedule-trigger");
  const joined = [makeEdge("in", "out")];

  it("aceita um diagrama completo", () => {
    expect(problemOf({ nodes: [input, makeNotice("out")], edges: joined })).toBeNull();
  });

  it.each([
    ["não há entrada", { nodes: [makeNotice("out")], edges: [] }, "no-input", null],
    ["não há saída", { nodes: [input], edges: [] }, "no-output", null],
    [
      "sobra um bloco solto",
      { nodes: [input, makeNotice("out"), codeless("x")], edges: joined },
      "loose-block",
      "x",
    ],
    [
      "falta escrever o texto",
      { nodes: [input, makeNotice("out", " ")], edges: joined },
      "missing-text",
      "out",
    ],
    [
      "o relógio não traz uma tarefa para mudar o prazo",
      {
        nodes: [
          daily,
          makeNode("out", "task-action", {
            operation: "complete",
          }),
        ],
        edges: joined,
      },
      "needs-task",
      "out",
    ],
    [
      "o relógio não traz o título",
      { nodes: [daily, makeNotice("out")], edges: joined },
      "missing-data",
      "out",
    ],
  ])("acusa quando %s", (_name, diagram, reason, nodeId) => {
    expect(problemOf(diagram)).toMatchObject({ reason, nodeId });
  });

  it("acusa o Trigger de Tarefa sem escolha", () => {
    const nodes = [makeNode("in", "task-trigger"), makeNotice("out")];

    expect(problemOf({ nodes, edges: joined })).toEqual({ reason: "missing-choice", nodeId: "in" });
  });

  it("acusa o Node que espera um campo que não chega", () => {
    const diagram = {
      nodes: [
        daily,
        makeNode("js", "node", {
          inputs: [{ name: "titulo", kind: "text", example: "x" }],
          sampleOutput: {},
        }),
        makeNotice("out", "Oi"),
      ],
      edges: [makeEdge("in", "js"), makeEdge("js", "out")],
    };

    expect(problemOf(diagram)).toEqual({
      reason: "missing-data",
      nodeId: "js",
      fields: [{ name: "titulo", expected: "text", arrives: null }],
    });
  });

  it("acusa o Node cujo código ainda não funciona", () => {
    expect(problemOf(withNode(null))).toEqual({ reason: "script-incomplete", nodeId: "js" });
  });

  it("acusa o Node que não entrega tudo o que o próximo espera", () => {
    const diagram = withNode({ titulo: "Tinta" });
    const node = diagram.nodes[1];
    if (node?.type === "node") node.settings.outputs = [{ name: "titulo", kind: "text" }];

    expect(problemOf(diagram)?.reason).toBe("script-incomplete");
  });

  it("aceita o Node que entrega tudo", () => {
    expect(problemOf(withNode({ titulo: "Tinta", valor: 264, tipo: "despesa" }))).toBeNull();
  });
});

describe("dados que passam", () => {
  it("dá ao código só os campos que o Node disse que recebe", () => {
    expect(argumentNamesOf(withNode(null), "js")).toEqual(["titulo"]);
  });

  it("acende o teste passo a passo", () => {
    const diagram: FlowDiagram = {
      nodes: [makeMilestoneTrigger("in", "closed"), codeless("js"), makeNotice("out")],
      edges: [makeEdge("in", "js"), makeEdge("js", "out")],
    };

    expect(rehearsalOf(diagram)).toEqual([["in"], ["js"], ["out"]]);
  });
});

describe("flowDiagramSchema", () => {
  it("recusa um bloco que não existe", () => {
    const node = { ...codeless("a"), type: "teleport" };

    expect(flowDiagramSchema.safeParse({ nodes: [node], edges: [] }).success).toBe(false);
  });

  it("recusa um ajuste fora do formato do bloco", () => {
    const node = makeNode("a", "schedule-trigger", { time: "25:00" });

    expect(flowDiagramSchema.safeParse({ nodes: [node], edges: [] }).success).toBe(false);
  });
});
