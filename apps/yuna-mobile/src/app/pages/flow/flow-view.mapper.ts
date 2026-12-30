/* O diagrama e a última execução como o canvas os desenha. */

import {
  type FlowData,
  type FlowDiagram,
  type FlowNode,
  type FlowPort,
  inspectDiagram,
} from "trama-engine/editor";
import { entryOf, lookOf } from "@/app/shared/flows/catalog";
import { SERVICES } from "@/app/shared/flows/services";
import { whenText } from "@/app/shared/flows/when-text";
import type { CanvasLink, Tile } from "./canvas/types";

export type ExecutedStep = {
  nodeId: string;
  status: Tile["status"];
  output: FlowData | null;
  port: FlowPort | null;
};

const UNKNOWN = { color: "#A3A8BB", path: SERVICES.code.path };

const TRIGGER_SUBTITLES: Record<string, string> = {
  "schedule-trigger": "horário",
  "manual-trigger": "na mão",
};

/** A linha miúda embaixo do nome: de onde a ação é, ou que começo é. */
function subtitleOf(node: FlowNode, isTrigger: boolean, service: string): string {
  if (isTrigger) return TRIGGER_SUBTITLES[node.type] ?? "quando acontecer";
  return node.type === "node" ? "JavaScript" : service;
}

function toTiles(diagram: FlowDiagram, executed: ExecutedStep[]): Tile[] {
  const { blocks, problem } = inspectDiagram(diagram);
  return blocks.map(({ node, ports }) => {
    const entry = entryOf(node);
    const look = entry ? lookOf(entry) : UNKNOWN;
    const isTrigger = entry?.service === "trigger";
    const list = (node.settings as { list?: string | null }).list;
    const service = entry ? SERVICES[entry.service].name : "Outra versão";
    return {
      id: node.id,
      position: node.position,
      ports,
      title: isTrigger ? whenText(node) : (entry?.title ?? "Card"),
      subtitle: subtitleOf(node, isTrigger, list ? "cada item" : service),
      color: look.color,
      path: look.path,
      isTrigger,
      status: executed.find((step) => step.nodeId === node.id)?.status ?? null,
      hasWarning: problem?.nodeId === node.id,
    };
  });
}

/** Uma busca entrega a lista dela; o resto, um item. */
function itemCount(output: FlowData): number {
  const lists = Object.values(output).filter(Array.isArray);
  return lists.at(-1)?.length ?? 1;
}

function toLinks(diagram: FlowDiagram, executed: ExecutedStep[]): CanvasLink[] {
  return diagram.edges.map((edge) => {
    const source = executed.find((step) => step.nodeId === edge.from);
    const passed =
      source?.status === "done" && source.output !== null && (source.port ?? "out") === edge.port;
    return { ...edge, count: passed ? itemCount(source.output as FlowData) : null };
  });
}

export const flowViewMapper = { toTiles, toLinks };
