/* Os cartões do diagrama. */

import { type FlowDiagram, type FlowEdge, inspectDiagram } from "trama-engine/editor";
import type { IconName } from "@/app/components/atoms/icon";
import { failureMapper } from "@/app/shared/failure.mapper";
import { entryOf } from "@/app/shared/flows/catalog";
import { orderedSteps } from "@/app/shared/flows/diagram-steps";
import { SERVICES } from "@/app/shared/flows/services";

export type StepCardView = {
  id: string;
  icon: IconName;
  title: string;
  subtitle: string;
  /** O que falta neste passo para poder ligar; `null` se nada. */
  warning: string | null;
  /** A ligação que sai dele para o próximo, onde o "+" do meio põe um passo. */
  next: FlowEdge | null;
};

function toViews(diagram: FlowDiagram): StepCardView[] {
  const { problem } = inspectDiagram(diagram);
  return orderedSteps(diagram).map((node) => {
    const entry = entryOf(node);
    const service = entry ? SERVICES[entry.service] : null;
    const list = (node.settings as { list?: string | null }).list;
    return {
      id: node.id,
      icon: service?.icon ?? "box",
      title: entry?.title ?? "Passo de outra versão",
      subtitle: [
        service?.name,
        list ? `cada item de ${list}` : null,
        node.asksFirst ? "pede o ok" : null,
      ]
        .filter(Boolean)
        .join(" · "),
      warning: problem?.nodeId === node.id ? failureMapper.toText(problem.reason) : null,
      next: diagram.edges.find((edge) => edge.from === node.id) ?? null,
    };
  });
}

export const flowPageMapper = { toViews };
