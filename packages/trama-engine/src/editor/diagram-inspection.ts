/* O que o editor mostra de um diagrama. Só funções puras. */

import type { FlowBlockFamily } from "../kernel/block.ts";
import { familyOf, portsOf } from "../kernel/registry.ts";
import { type FlowField, kindOf } from "../model/data.ts";
import {
  type FlowProblem,
  isIncompleteNode,
  linkedNodeIds,
  needsMoneyApproval,
  problemOf,
  rehearsalOf,
  requireNode,
  sampleInputOf,
} from "../model/diagram.ts";
import type { FlowDiagram, FlowNode, FlowNodeType, FlowPort } from "../model/flow.ts";

export type InspectedBlock = {
  node: FlowNode;
  family: FlowBlockFamily;
  ports: readonly FlowPort[];
  /** Falta escolher ou escrever alguma coisa nele. */
  isIncomplete: boolean;
  /** Nenhuma entrada chega até ele. */
  isLoose: boolean;
  /** O bloco de onde vêm os dados que ele recebe: um Trigger ou um Node; `null` se nenhum. */
  dataFrom: FlowNodeType | null;
  /** Os campos que chegam até ele, com o tipo de cada um. */
  incoming: FlowField[];
  /** Pede o ok da pessoa, por escolha dela ou porque mexe em dinheiro. */
  asksApproval: boolean;
  /** Pede o ok mesmo sem a pessoa escolher, e isso não se desliga. */
  alwaysAsksApproval: boolean;
  /** Só no Node: o que o código disse ao falhar no ensaio. */
  error: string | null;
};

export type InspectedDiagram = {
  /** O que falta para poder ligar; `null` se está pronto. */
  problem: FlowProblem | null;
  blocks: InspectedBlock[];
  /** Os blocos do teste, na ordem em que acendem. */
  rehearsal: string[][];
};

/** Olha um diagrama e conta o que o editor precisa mostrar dele. Não muda nada. */
export function inspectDiagram(
  diagram: FlowDiagram,
  errorByNodeId: Record<string, string> = {},
): InspectedDiagram {
  const linkedIds = linkedNodeIds(diagram);
  return {
    problem: problemOf(diagram),
    rehearsal: rehearsalOf(diagram),
    blocks: diagram.nodes.map((node) => {
      const alwaysAsksApproval = needsMoneyApproval(diagram, node.id);
      return {
        node,
        family: familyOf(node.type),
        ports: portsOf(node.type),
        isIncomplete: isIncompleteNode(node),
        isLoose: !linkedIds.has(node.id),
        dataFrom: dataSourceOf(diagram, node.id),
        incoming: incomingOf(diagram, node.id),
        asksApproval: node.asksFirst || alwaysAsksApproval,
        alwaysAsksApproval,
        error: errorByNodeId[node.id] ?? null,
      };
    }),
  };
}

/** Sobe pela primeira ligação até quem produz os dados. */
function dataSourceOf(diagram: FlowDiagram, nodeId: string): FlowNodeType | null {
  const edge = diagram.edges.find((candidate) => candidate.to === nodeId);
  if (edge === undefined) return null;
  const { type } = requireNode(diagram, edge.from);
  const isSource = familyOf(type) === "input" || type === "node";
  return isSource ? type : dataSourceOf(diagram, edge.from);
}

function incomingOf(diagram: FlowDiagram, nodeId: string): FlowField[] {
  if (familyOf(requireNode(diagram, nodeId).type) === "input") return [];
  return Object.entries(sampleInputOf(diagram, nodeId)).map(([name, value]) => ({
    name,
    kind: kindOf(value),
  }));
}
