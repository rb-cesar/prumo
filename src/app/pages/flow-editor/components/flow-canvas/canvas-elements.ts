/* O diagrama do Prumo no formato que o React Flow desenha. */

import type { Edge, Node } from "@xyflow/react";
import type { FlowBlockView } from "@/app/shared/flow-block-display";
import type { FlowEdge, FlowNode, FlowPort } from "@/controllers/flow.controller";

export type CanvasMark = "selected" | "target" | "lit" | "dimmed" | null;

export type CanvasBlock = {
  view: FlowBlockView;
  position: FlowNode["position"];
  mark: CanvasMark;
  /** A saída que espera o bloco de destino. */
  linkingPort: FlowPort | null;
};
export type CanvasEdge = { edge: FlowEdge; mark: "selected" | "lit" | null };

export type BlockNode = Node<
  { view: FlowBlockView; mark: CanvasMark; linkingPort: FlowPort | null },
  "block"
>;
export type WireEdge = Edge<{ edge: FlowEdge; mark: CanvasEdge["mark"] }, "wire">;

export const wireId = ({ from, port, to }: FlowEdge) => `${from}:${port}:${to}`;

/** Mantém de `current` o que o React Flow já mediu, para o bloco não piscar a cada mudança. */
export function blockNodes(blocks: readonly CanvasBlock[], current: BlockNode[]): BlockNode[] {
  return blocks.map(({ view, position, mark, linkingPort }) => ({
    ...current.find((node) => node.id === view.id),
    id: view.id,
    type: "block",
    position,
    data: { view, mark, linkingPort },
  }));
}

export function wireEdges(edges: readonly CanvasEdge[]): WireEdge[] {
  return edges.map(({ edge, mark }) => ({
    id: wireId(edge),
    type: "wire",
    source: edge.from,
    sourceHandle: edge.port,
    target: edge.to,
    data: { edge, mark },
    // Por cima dos blocos só quando tocada: os botões dela não podem ficar escondidos.
    zIndex: mark === "selected" ? 10 : 0,
  }));
}
