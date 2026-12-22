import type { FlowDiagram } from "trama-engine";
import { makeEdge, makeNode } from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import { FlowInspectionService } from "./flow-inspection.service";

/** Tarefa fechada → tem prazo? → sim: script → criar tarefa com valor. */
const diagram: FlowDiagram = {
  nodes: [
    makeNode("in", "task-closed"),
    makeNode("if", "condition"),
    makeNode("js", "script", { body: "", sampleOutput: { titulo: "Tinta", valor: 10 } }),
    makeNode("out", "create-task", { hasReceivedMoney: true }),
    makeNode("solto", "wait"),
  ],
  edges: [makeEdge("in", "if"), makeEdge("if", "js", "yes"), makeEdge("js", "out")],
};

const blockOf = (nodeId: string) =>
  new FlowInspectionService()
    .inspect(diagram, { js: "x não existe" })
    .blocks.find((block) => block.node.id === nodeId);

describe("FlowInspectionService", () => {
  it("diz de onde vêm os dados, passando pela decisão", () => {
    expect(blockOf("js")?.dataFrom).toBe("task-closed");
    expect(blockOf("out")?.dataFrom).toBe("script");
    expect(blockOf("solto")).toMatchObject({ dataFrom: null, isLoose: true });
  });

  it("diz o que falta ao script entregar", () => {
    expect(blockOf("js")?.script).toMatchObject({
      undeliveredNames: ["tipo"],
      nextTypes: ["create-task"],
      error: "x não existe",
    });
  });

  it("marca o pedido de ok do dinheiro que passou por um script", () => {
    expect(blockOf("out")).toMatchObject({ asksApproval: true, alwaysAsksApproval: true });
    expect(blockOf("if")?.asksApproval).toBe(false);
  });
});
