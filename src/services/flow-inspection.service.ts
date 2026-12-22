import {
  argumentNamesOf,
  demandAfter,
  type FlowBlockFamily,
  type FlowData,
  type FlowDiagram,
  type FlowField,
  type FlowNode,
  type FlowNodeType,
  type FlowPort,
  type FlowProblem,
  familyOf,
  linkedNodeIds,
  needsMoneyApproval,
  portsOf,
  problemOf,
  rehearsalOf,
  requireNode,
  sampleInputOf,
  undeliveredFields,
} from "trama-engine";
import { ServiceBase } from "./_service.base";

/** O que o editor mostra só de um script. */
export type InspectedScript = {
  argumentNames: string[];
  sampleInput: FlowData;
  /** O que saiu com o exemplo; `null` se ainda não rodou ou falhou. */
  sampleOutput: FlowData | null;
  /** O que o código disse ao falhar. */
  error: string | null;
  /** O que os próximos blocos esperam receber. */
  expectedFields: FlowField[];
  undeliveredNames: string[];
  nextTypes: FlowNodeType[];
};

export type InspectedBlock = {
  node: FlowNode;
  family: FlowBlockFamily;
  ports: readonly FlowPort[];
  /** Nenhuma entrada chega até ele. */
  isLoose: boolean;
  /** O bloco de onde vêm os dados que ele recebe: uma entrada ou um script; `null` se nenhum. */
  dataFrom: FlowNodeType | null;
  /** Pede o ok da pessoa, por escolha dela ou porque leva dinheiro que passou por um script. */
  asksApproval: boolean;
  /** Pede o ok mesmo sem a pessoa escolher, e isso não se desliga. */
  alwaysAsksApproval: boolean;
  script: InspectedScript | null;
};

export type InspectedDiagram = {
  /** O que falta para poder ligar; `null` se está pronto. */
  problem: FlowProblem | null;
  blocks: InspectedBlock[];
  /** Os blocos do teste, na ordem em que acendem. */
  rehearsal: string[][];
};

/** Olha um diagrama e conta o que o editor precisa mostrar dele. Não muda nada. */
export class FlowInspectionService extends ServiceBase {
  inspect(diagram: FlowDiagram, errorByNodeId: Record<string, string> = {}): InspectedDiagram {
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
          isLoose: !linkedIds.has(node.id),
          dataFrom: this.dataSourceOf(diagram, node.id),
          asksApproval: node.asksFirst || alwaysAsksApproval,
          alwaysAsksApproval,
          script: this.inspectScript(diagram, node, errorByNodeId[node.id] ?? null),
        };
      }),
    };
  }

  /** Sobe pela primeira ligação até quem produz os dados: decisão e espera só os deixam passar. */
  private dataSourceOf(diagram: FlowDiagram, nodeId: string): FlowNodeType | null {
    const edge = diagram.edges.find((candidate) => candidate.to === nodeId);
    if (edge === undefined) return null;
    const { type } = requireNode(diagram, edge.from);
    const isSource = familyOf(type) === "input" || type === "script";
    return isSource ? type : this.dataSourceOf(diagram, edge.from);
  }

  private inspectScript(
    diagram: FlowDiagram,
    node: FlowNode,
    error: string | null,
  ): InspectedScript | null {
    if (node.type !== "script") return null;
    const { fields, nodeIds } = demandAfter(diagram, node.id);
    const { sampleOutput } = node.settings;
    const undelivered = undeliveredFields(diagram, node.id, sampleOutput ?? {});
    return {
      argumentNames: argumentNamesOf(diagram, node.id),
      sampleInput: sampleInputOf(diagram, node.id),
      sampleOutput,
      error,
      expectedFields: fields,
      undeliveredNames: undelivered.map((field) => field.name),
      nextTypes: nodeIds.map((nextId) => requireNode(diagram, nextId).type),
    };
  }
}
