import { describe, expect, it } from "vitest";
import type { FlowDiagram } from "../model/flow.ts";
import { makeEdge, makeMilestoneTrigger, makeNode } from "../testing/flow-builders.ts";
import { inspectDiagram } from "./diagram-inspection.ts";

/** Tarefa fechada → Node → criar tarefa com valor; um Node solto. */
const diagram: FlowDiagram = {
  nodes: [
    makeMilestoneTrigger("in", "closed"),
    makeNode("js", "node", {
      outputs: [{ name: "valor", kind: "number" }],
      sampleOutput: { valor: 10 },
    }),
    makeNode("out", "milestone-action", {
      milestoneId: "quarto",
      title: { from: "field", name: "titulo" },
      amount: { from: "field", name: "valor" },
    }),
    makeNode("solto", "node"),
  ],
  edges: [makeEdge("in", "js"), makeEdge("js", "out")],
};

const blockOf = (nodeId: string) =>
  inspectDiagram(diagram, { js: "x não existe" }).blocks.find((block) => block.node.id === nodeId);

describe("diagram-inspection", () => {
  it("diz de onde vêm os dados e o que chega", () => {
    expect(blockOf("js")?.dataFrom).toBe("milestone-trigger");
    expect(blockOf("out")).toMatchObject({
      dataFrom: "node",
      incoming: [{ name: "valor", kind: "number" }],
    });
    expect(blockOf("solto")).toMatchObject({ dataFrom: null, isLoose: true });
  });

  it("leva o erro do ensaio até o Node", () => {
    expect(blockOf("js")?.error).toBe("x não existe");
  });

  it("marca o pedido de ok de quem mexe em dinheiro", () => {
    expect(blockOf("out")).toMatchObject({ asksApproval: true, alwaysAsksApproval: true });
    expect(blockOf("js")?.asksApproval).toBe(false);
  });
});
