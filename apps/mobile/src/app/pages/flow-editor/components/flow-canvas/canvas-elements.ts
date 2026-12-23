/* O diagrama do Prumo no formato que o React Flow desenha. */

import type { Edge, Node } from "@xyflow/react";
import type { FlowEdge, FlowNode, FlowPort } from "trama-engine/editor";
import type { FlowBlockView } from "@/app/shared/flow-block.mapper";

export type CanvasMark = "selected" | "target" | null;

export type CanvasBlock = {
  view: FlowBlockView;
  position: FlowNode["position"];
  mark: CanvasMark;
  /** A saída que espera o bloco de destino. */
  linkingPort: FlowPort | null;
  /** O fio está solto embaixo dele: oferece criar o que vem depois. */
  isOpenEnded: boolean;
};
export type CanvasEdge = { edge: FlowEdge; mark: "selected" | null };

export type BlockNode = Node<Omit<CanvasBlock, "position">, "block">;
export type WireEdge = Edge<{ edge: FlowEdge; mark: CanvasEdge["mark"] }, "wire">;

export const wireId = ({ from, port, to }: FlowEdge) => `${from}:${port}:${to}`;

/** Mantém de `current` o que o React Flow já mediu, para o bloco não piscar a cada mudança. */
export function blockNodes(blocks: readonly CanvasBlock[], current: BlockNode[]): BlockNode[] {
  return blocks.map(({ position, ...data }) => ({
    ...current.find((node) => node.id === data.view.id),
    id: data.view.id,
    type: "block",
    position,
    data,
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
