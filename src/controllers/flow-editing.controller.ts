/*
 * O que o editor pede enquanto a pessoa monta o diagrama (ADR 0010). Nada aqui grava: cada pedido
 * devolve outro diagrama, e a tela decide quando guardar (`flow.controller.ts`).
 */

import type { FlowDiagram, FlowEdge, FlowNode, FlowNodeType } from "trama-engine";
import { type BlockPlace, FlowEditingService } from "../services/flow-editing.service";
import { FlowInspectionService } from "../services/flow-inspection.service";
import { FlowRehearsalService } from "../services/flow-rehearsal.service";

export { BLOCK_WIDTH, type BlockPlace } from "../services/flow-editing.service";

const flowEditingService = new FlowEditingService();
const flowInspectionService = new FlowInspectionService();
const flowRehearsalService = new FlowRehearsalService();

/** Sempre o mesmo objeto: a tela pode citá-lo num efeito sem repetir o efeito. */
const editing = {
  blockTypes: flowEditingService.listBlockTypes(),
  /** O que o editor mostra de um diagrama; `errorByNodeId` vem do último ensaio. */
  inspect: (diagram: FlowDiagram, errorByNodeId: Record<string, string>) =>
    flowInspectionService.inspect(diagram, errorByNodeId),
  add: (diagram: FlowDiagram, type: FlowNodeType, place: BlockPlace) =>
    flowEditingService.add(diagram, type, place),
  connect: (diagram: FlowDiagram, edge: FlowEdge) => flowEditingService.connect(diagram, edge),
  replace: (diagram: FlowDiagram, node: FlowNode) => flowEditingService.replace(diagram, node),
  removeNode: (diagram: FlowDiagram, nodeId: string) =>
    flowEditingService.removeNode(diagram, nodeId),
  removeEdge: (diagram: FlowDiagram, edge: FlowEdge) =>
    flowEditingService.removeEdge(diagram, edge),
  fillScript: (diagram: FlowDiagram, nodeId: string) =>
    flowEditingService.fillScript(diagram, nodeId),
  /** Roda os scripts com os dados de exemplo. */
  rehearse: (diagram: FlowDiagram) => flowRehearsalService.rehearse(diagram),
  adoptSamples: (current: FlowDiagram, rehearsed: FlowDiagram) =>
    flowRehearsalService.adoptSamples(current, rehearsed),
};

export function useFlowEditingController() {
  return editing;
}
