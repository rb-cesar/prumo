import { type FlowDiagram, rehearsalOf } from "trama-engine";
import { makeEdge, makeNode } from "trama-engine/testing";
import { describe, expect, it } from "vitest";
import { FlowEditingService } from "./flow-editing.service";

const editing = new FlowEditingService();
const empty: FlowDiagram = { nodes: [], edges: [] };

/** n1: tarefa fechada → n2: avisar. */
const pair: FlowDiagram = {
  nodes: [
    makeNode("n1", "task-closed"),
    { ...makeNode("n2", "notify"), position: { x: 0, y: 216 } },
  ],
  edges: [makeEdge("n1", "n2")],
};

describe("FlowEditingService", () => {
  it("põe o primeiro bloco onde foi pedido", () => {
    const added = editing.add(empty, "daily", { kind: "free", position: { x: 10, y: 20 } });

    expect(added.nodeId).toBe("n1");
    expect(added.diagram.nodes[0]).toMatchObject({ type: "daily", position: { x: 10, y: 20 } });
  });

  it("põe abaixo o bloco solto que cairia em cima de outro", () => {
    const { diagram } = editing.add(pair, "wait", { kind: "free", position: { x: 20, y: 10 } });

    expect(diagram.nodes[2]?.position).toEqual({ x: 20, y: 442 });
  });

  it("liga o bloco novo ao de cima, abaixo dele", () => {
    const { diagram } = editing.add(pair, "wait", { kind: "after", from: "n1", port: "out" });

    expect(diagram.edges).toContainEqual(makeEdge("n1", "n3"));
    expect(diagram.nodes[2]?.position).toEqual({ x: 208, y: 216 });
  });

  it("coloca um bloco no meio da ligação e abre espaço", () => {
    const { diagram } = editing.add(pair, "condition", {
      kind: "between",
      edge: makeEdge("n1", "n2"),
    });

    expect(rehearsalOf(diagram)).toEqual([["n1"], ["n3"], ["n2"]]);
    expect(diagram.edges).toHaveLength(2);
    expect(diagram.nodes.map((node) => node.position.y)).toEqual([0, 432, 216]);
  });

  it("faz o script nascer escrito para o próximo bloco", () => {
    const { diagram } = editing.add(pair, "script", {
      kind: "between",
      edge: makeEdge("n1", "n2"),
    });

    expect(diagram.nodes[2]?.settings).toMatchObject({
      body: expect.stringContaining("return {\n    titulo\n  };"),
    });
  });

  it("tira o bloco com as ligações dele", () => {
    expect(editing.removeNode(pair, "n2")).toEqual({ nodes: [pair.nodes[0]], edges: [] });
  });

  it("recusa uma ligação que faria o fluxo girar", () => {
    const loop: FlowDiagram = {
      nodes: [makeNode("a", "wait"), makeNode("b", "wait")],
      edges: [makeEdge("a", "b")],
    };

    expect(editing.connect(loop, makeEdge("b", "a"))).toEqual({
      ok: false,
      reason: "flow-would-loop",
    });
  });
});
