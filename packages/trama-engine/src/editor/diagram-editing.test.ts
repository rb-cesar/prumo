import { describe, expect, it } from "vitest";
import { link, rehearsalOf } from "../model/diagram.ts";
import type { FlowDiagram } from "../model/flow.ts";
import { makeEdge, makeMilestoneTrigger, makeNode, makeNotice } from "../testing/flow-builders.ts";
import { addBlock, removeBlock } from "./diagram-editing.ts";

const empty: FlowDiagram = { nodes: [], edges: [] };

/** n1: tarefa fechada → n2: avisar. */
const pair: FlowDiagram = {
  nodes: [
    makeMilestoneTrigger("n1", "closed"),
    { ...makeNotice("n2"), position: { x: 0, y: 216 } },
  ],
  edges: [makeEdge("n1", "n2")],
};

describe("diagram-editing", () => {
  it("põe o primeiro bloco onde foi pedido", () => {
    const added = addBlock(empty, "schedule-trigger", { kind: "free", position: { x: 10, y: 20 } });

    expect(added.nodeId).toBe("n1");
    expect(added.diagram.nodes[0]).toMatchObject({
      type: "schedule-trigger",
      position: { x: 10, y: 20 },
    });
  });

  it("põe abaixo o bloco solto que cairia em cima de outro", () => {
    const { diagram } = addBlock(pair, "node", { kind: "free", position: { x: 20, y: 10 } });

    expect(diagram.nodes[2]?.position).toEqual({ x: 20, y: 442 });
  });

  it("liga o bloco novo ao de cima, abaixo dele", () => {
    const { diagram } = addBlock(pair, "node", { kind: "after", from: "n1", port: "out" });

    expect(diagram.edges).toContainEqual(makeEdge("n1", "n3"));
    expect(diagram.nodes[2]?.position).toEqual({ x: 208, y: 216 });
  });

  it("coloca um bloco no meio da ligação e abre espaço", () => {
    const { diagram } = addBlock(pair, "node", { kind: "between", edge: makeEdge("n1", "n2") });

    expect(rehearsalOf(diagram)).toEqual([["n1"], ["n3"], ["n2"]]);
    expect(diagram.edges).toHaveLength(2);
    expect(diagram.nodes.map((node) => node.position.y)).toEqual([0, 432, 216]);
  });

  it("faz o Node nascer recebendo e entregando o que vem antes", () => {
    const { diagram } = addBlock(pair, "node", { kind: "after", from: "n1", port: "out" });
    const node = diagram.nodes[2];

    expect(node?.settings).toMatchObject({
      inputs: expect.arrayContaining([{ name: "prazo", kind: "date", example: "2026-12-23" }]),
      outputs: expect.arrayContaining([{ name: "valor", kind: "number" }]),
      body: expect.stringContaining("titulo,"),
    });
  });

  it("faz a Action de Tarefa nascer pedindo o ok", () => {
    const { diagram } = addBlock(pair, "task-action", { kind: "after", from: "n1", port: "out" });

    expect(diagram.nodes[2]?.asksFirst).toBe(true);
  });

  it("tira o bloco com as ligações dele", () => {
    expect(removeBlock(pair, "n2")).toEqual({ nodes: [pair.nodes[0]], edges: [] });
  });

  it("recusa uma ligação que faria o fluxo girar", () => {
    const loop: FlowDiagram = {
      nodes: [makeNode("a", "node"), makeNode("b", "node")],
      edges: [makeEdge("a", "b")],
    };

    expect(link(loop, makeEdge("b", "a"))).toEqual({
      ok: false,
      reason: "flow-would-loop",
    });
  });
});
