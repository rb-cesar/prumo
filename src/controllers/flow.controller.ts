/*
 * O que as telas pedem sobre fluxos (ADR 0010): a lista, um fluxo só, e o que se faz com um deles.
 */

import { useQuery } from "@tanstack/react-query";
import type { FlowDiagram } from "trama-engine";
import type { FlowRefusal } from "../schemas/flow.schema";
import { FlowService } from "../services/flow.service";
import { FlowInspectionService } from "../services/flow-inspection.service";
import { useWriteController } from "./_controller.base";
import { automationService, flowRunKeys } from "./automation.controller";

export type {
  ConditionTest,
  Flow,
  FlowBlockFamily,
  FlowData,
  FlowDiagram,
  FlowEdge,
  FlowField,
  FlowFieldKind,
  FlowNode,
  FlowNodeOf,
  FlowNodeType,
  FlowPort,
  FlowProblem,
  FlowProblemReason,
  FlowRunStatus,
  FlowSettingsOf,
  FlowStepFailure,
} from "trama-engine";
export type { FlowRefusal } from "../schemas/flow.schema";
export type {
  InspectedBlock,
  InspectedDiagram,
  InspectedScript,
} from "../services/flow-inspection.service";

const flowService = new FlowService(automationService);
const flowInspectionService = new FlowInspectionService();

export const flowKeys = { all: ["flows"] as const };

export function useFlowController() {
  const write = useWriteController();
  const query = useQuery({ queryKey: flowKeys.all, queryFn: () => flowService.list() });
  const flows = query.data ?? [];

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "ready",
    /** Cada fluxo com o que a tela mostra do diagrama dele, na ordem em que foram criados. */
    flows: flows.map((flow) => ({ flow, inspected: flowInspectionService.inspect(flow.diagram) })),
    /** `null` se o fluxo não existe ou ainda não carregou. */
    flowOf: (flowId: string) => flows.find((flow) => flow.id === flowId) ?? null,
    create: (request: { id: string; name: string }) =>
      write<FlowRefusal>(() => flowService.create(request), flowKeys.all),
    rename: (flowId: string, name: string) =>
      write<FlowRefusal>(() => flowService.rename(flowId, name), flowKeys.all),
    saveDiagram: (flowId: string, diagram: FlowDiagram) =>
      write<FlowRefusal>(() => flowService.saveDiagram(flowId, diagram), flowKeys.all),
    turnOn: (flowId: string) => write<FlowRefusal>(() => flowService.turnOn(flowId), flowKeys.all),
    turnOff: (flowId: string) =>
      write<FlowRefusal>(() => flowService.turnOff(flowId), flowKeys.all, flowRunKeys.all),
    remove: (flowId: string) =>
      write<FlowRefusal>(() => flowService.remove(flowId), flowKeys.all, flowRunKeys.all),
  } as const;
}
