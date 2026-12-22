/* Do diagrama e do que a pessoa está fazendo para o que o desenho mostra. */

import { flowBlockView } from "@/app/shared/flow-block-display";
import type {
  FlowDiagram,
  FlowEdge,
  FlowPort,
  InspectedBlock,
  InspectedDiagram,
} from "@/controllers/flow.controller";
import type { BlockPlace } from "@/controllers/flow-editing.controller";
import type { Milestone } from "@/schemas/milestone.schema";
import type { CanvasBlock, CanvasEdge, CanvasMark } from "../flow-canvas/canvas-elements";

/** Em que a pessoa está mexendo: uma coisa por vez. */
export type Focus =
  | { kind: "block"; nodeId: string }
  | { kind: "edge"; edge: FlowEdge }
  /** Tocou numa saída e falta tocar no destino. */
  | { kind: "linking"; from: string; port: FlowPort }
  | { kind: "palette"; place: BlockPlace }
  | { kind: "settings" }
  | null;

type LitIds = ReadonlySet<string> | null;

const isSame = (first: FlowEdge, second: FlowEdge) =>
  first.from === second.from && first.port === second.port && first.to === second.to;

function markOf({ node, family }: InspectedBlock, focus: Focus, litIds: LitIds): CanvasMark {
  if (litIds !== null) return litIds.has(node.id) ? "lit" : "dimmed";
  if (focus?.kind === "block" && focus.nodeId === node.id) return "selected";
  const canReceive = focus?.kind === "linking" && focus.from !== node.id && family !== "input";
  return canReceive ? "target" : null;
}

export function canvasBlocks(
  { blocks }: InspectedDiagram,
  milestones: readonly Milestone[],
  focus: Focus,
  litIds: LitIds,
): CanvasBlock[] {
  return blocks.map((block) => ({
    view: flowBlockView(block, milestones),
    position: block.node.position,
    mark: markOf(block, focus, litIds),
    linkingPort: focus?.kind === "linking" && focus.from === block.node.id ? focus.port : null,
  }));
}

export function canvasEdges({ edges }: FlowDiagram, focus: Focus, litIds: LitIds): CanvasEdge[] {
  return edges.map((edge) => {
    const isLit = litIds?.has(edge.from) && litIds.has(edge.to) && edge.port !== "no";
    const isSelected = focus?.kind === "edge" && isSame(focus.edge, edge);
    return { edge, mark: isLit ? "lit" : isSelected ? "selected" : null };
  });
}

/** O título da folha de blocos e o que cabe em cada lugar. */
export function paletteOf({ place, hasInput }: { place: BlockPlace; hasInput: boolean }) {
  if (place.kind === "between") {
    return {
      title: "Tratar no meio",
      families: ["treatment"],
      initialFamily: "treatment",
    } as const;
  }
  if (place.kind === "after") {
    return {
      title: "O que vem depois?",
      families: ["treatment", "output"],
      initialFamily: "output",
    } as const;
  }
  return {
    title: "Escolha um bloco",
    families: ["input", "treatment", "output"],
    initialFamily: hasInput ? "output" : "input",
  } as const;
}
