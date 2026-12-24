import type { FlowDiagram, FlowNode } from "../model/flow.ts";

/** Troca um bloco inteiro: os ajustes, a posição ou o "pedir ok". */
export function replaceBlock(diagram: FlowDiagram, node: FlowNode): FlowDiagram {
  const nodes = diagram.nodes.map((other) => (other.id === node.id ? node : other));
  return { ...diagram, nodes };
}
