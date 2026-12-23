/* Fluxos de exemplo para os testes. */

import { blockOf } from "../kernel/registry.ts";
import type {
  Flow,
  FlowEdge,
  FlowNode,
  FlowNodeType,
  FlowPort,
  FlowSettingsOf,
} from "../model/flow.ts";

/** Um bloco com os ajustes de fábrica, menos os que o teste muda. */
export function makeNode<Type extends FlowNodeType>(
  id: string,
  type: Type,
  settings: Partial<FlowSettingsOf<Type>> = {},
  asksFirst = false,
): FlowNode {
  return {
    id,
    type,
    asksFirst,
    position: { x: 0, y: 0 },
    settings: { ...blockOf(type).initialSettings, ...settings },
  } as FlowNode;
}

/** O Trigger de Milestone já preenchido: tarefa criada ou concluída nele. */
export const makeMilestoneTrigger = (
  id: string,
  event: "created" | "closed",
  milestoneId = "quarto",
) => makeNode(id, "milestone-trigger", { milestoneId, event });

/** A Action de Aviso já preenchida; sem mensagem dita, avisa o título que chegou. */
export const makeNotice = (id: string, written?: string, asksFirst = false) => {
  const message =
    written === undefined
      ? ({ from: "field", name: "titulo" } as const)
      : ({ from: "fixed", value: written } as const);
  return makeNode(id, "notice-action", { message }, asksFirst);
};

/** Uma ligação: `makeEdge("a", "b")`. */
export const makeEdge = (from: string, to: string, port: FlowPort = "out"): FlowEdge => ({
  from,
  port,
  to,
});

export function makeFlow(nodes: FlowNode[], edges: FlowEdge[], fields: Partial<Flow> = {}): Flow {
  return {
    id: "flow",
    name: "Fluxo de teste",
    diagram: { nodes, edges },
    activeSince: "2026-12-01T00:00:00.000Z",
    ...fields,
  };
}
