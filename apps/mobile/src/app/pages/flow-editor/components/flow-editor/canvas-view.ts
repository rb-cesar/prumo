/* Do diagrama e do que a pessoa está fazendo para o que o desenho mostra. */

import type {
  BlockPlace,
  FlowBlockFamily,
  FlowDiagram,
  FlowEdge,
  FlowPort,
  InspectedBlock,
  InspectedDiagram,
  RehearsalStep,
} from "trama-engine/editor";
import { flowBlockMapper } from "@/app/shared/flow-block.mapper";
import type { PhraseContext } from "@/app/shared/flow-block-phrase";
import {
  type CanvasBlock,
  type CanvasEdge,
  type CanvasMark,
  wireId,
} from "../flow-canvas/canvas-elements";

/** Em que a pessoa está mexendo: uma coisa por vez. */
export type Focus =
  /** A folha de um bloco, com o fluxo como fica se ela for salva. */
  | { kind: "block"; nodeId: string; diagram: FlowDiagram; isNew: boolean }
  | { kind: "edge"; edge: FlowEdge }
  /** Tocou numa saída e falta tocar no destino. */
  | { kind: "linking"; from: string; port: FlowPort }
  | { kind: "palette"; place: BlockPlace; only?: FlowBlockFamily }
  | { kind: "test"; diagram: FlowDiagram; steps: RehearsalStep[] }
  | { kind: "settings" }
  | null;

function markOf({ node, family }: InspectedBlock, focus: Focus): CanvasMark {
  if (focus?.kind === "block" && focus.nodeId === node.id) return "selected";
  const canReceive = focus?.kind === "linking" && focus.from !== node.id && family !== "input";
  return canReceive ? "target" : null;
}

export function canvasBlocks(
  { blocks }: InspectedDiagram,
  edges: FlowDiagram["edges"],
  context: PhraseContext,
  focus: Focus,
): CanvasBlock[] {
  return blocks.map((block) => ({
    view: flowBlockMapper.toView(block, context),
    position: block.node.position,
    mark: markOf(block, focus),
    linkingPort: focus?.kind === "linking" && focus.from === block.node.id ? focus.port : null,
    openPorts: block.ports.filter(
      (port) => !edges.some((edge) => edge.from === block.node.id && edge.port === port),
    ),
  }));
}

export function canvasEdges({ edges }: FlowDiagram, focus: Focus): CanvasEdge[] {
  return edges.map((edge) => {
    const isSelected = focus?.kind === "edge" && wireId(focus.edge) === wireId(edge);
    return { edge, mark: isSelected ? "selected" : null };
  });
}

type PaletteRequest = { place: BlockPlace; only?: FlowBlockFamily; hasInput: boolean };

/** O título da folha de escolha e o que cabe em cada lugar. */
export function paletteOf({ place, only, hasInput }: PaletteRequest) {
  if (only === "output") {
    return { title: "Nova Action", families: ["output"], initialFamily: "output" } as const;
  }
  if (only === "treatment") {
    return { title: "Novo Node", families: ["treatment"], initialFamily: "treatment" } as const;
  }
  if (place.kind === "between") {
    return {
      title: "No meio",
      families: ["treatment", "output"],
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
    title: "Novo Node",
    families: ["input", "treatment", "output"],
    initialFamily: hasInput ? "output" : "input",
  } as const;
}
