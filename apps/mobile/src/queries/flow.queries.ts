/*
 * O que as telas pedem à API sobre fluxos: a lista, um fluxo só, o ensaio dos scripts e o que se faz com
 * um fluxo.
 */

import {
  type CreateFlowRequest,
  createFlowRequestSchema,
  type EditFlowRequest,
  editFlowRequestSchema,
  type FlowListResponse,
  type FlowRefusal,
  type RehearseFlowResponse,
} from "@prumo/shared/schemas/flow.schema";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type Flow, type FlowDiagram, inspectDiagram } from "trama-engine/editor";
import { ValidationError } from "../helpers/application-error";
import { handleError } from "../helpers/handle-error";
import { parseWith } from "../helpers/parse-with";
import { apiClient } from "../infra/api-client";
import { LocalNotifier } from "../infra/notifier/local-notifier";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";
import { flowRunKeys } from "./automation-keys";
import { taskKeys } from "./task.queries";

const localNotifier = new LocalNotifier();

export const flowKeys = { all: ["flows"] as const };

const requestRehearsal = async (diagram: FlowDiagram): Promise<RehearseFlowResponse> =>
  (await apiClient["flow-rehearsals"].$post({ json: { diagram } })).json();

/** Sem Node não há código para ensaiar, e o pedido nem sai. */
async function rehearse(diagram: FlowDiagram): Promise<RehearseFlowResponse> {
  const hasCode = diagram.nodes.some((node) => node.type === "node");
  if (hasCode) return requestRehearsal(diagram);
  return { diagram, errorByNodeId: {}, returnedByNodeId: {}, steps: [] };
}

export function useFlowQueries() {
  const queryClient = useQueryClient();
  const { write, isWriting } = useWriteQueries();
  const query = useQuery({
    queryKey: flowKeys.all,
    queryFn: async () => (await apiClient.flows.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
  const flows: Flow[] = query.data?.flows ?? [];

  const edit = (flowId: string, request: EditFlowRequest) =>
    write<FlowRefusal>(
      () =>
        apiClient.flows[":flowId"].$patch({
          param: { flowId },
          json: parseWith(editFlowRequestSchema, request),
        }),
      flowKeys.all,
    );
  const changeActivity = (flowId: string, isOn: boolean) =>
    apiClient.flows[":flowId"].activity.$put({ param: { flowId }, json: { isOn } });

  return {
    status: statusOf(query),
    /** Cada fluxo com o que a tela mostra do diagrama dele, na ordem em que foram criados. */
    flows: flows.map((flow) => ({ flow, inspected: inspectDiagram(flow.diagram) })),
    /** `null` se o fluxo não existe ou ainda não carregou. */
    flowOf: (flowId: string) => flows.find((flow) => flow.id === flowId) ?? null,
    isWriting,
    create: (request: CreateFlowRequest) =>
      write<FlowRefusal>(
        () => apiClient.flows.$post({ json: parseWith(createFlowRequestSchema, request) }),
        flowKeys.all,
      ),
    rename: (flowId: string, name: string) => edit(flowId, { name }),
    saveDiagram: (flowId: string, diagram: FlowDiagram) => edit(flowId, { diagram }),
    /** O teste do fluxo inteiro: o que entrou e saiu de cada passo. Não grava nada. */
    trace: (diagram: FlowDiagram) =>
      handleError<RehearseFlowResponse, FlowRefusal | "api-unavailable" | "invalid-access-key">(
        () => requestRehearsal(diagram),
      ),
    /** Roda o código dos Nodes com os dados de exemplo. Não grava nada. */
    rehearse: (diagram: FlowDiagram) =>
      handleError<RehearseFlowResponse, FlowRefusal | "api-unavailable" | "invalid-access-key">(
        () => rehearse(diagram),
      ),
    /** Mostra o diagrama já, enquanto a API ainda o guarda. */
    keepDiagram(flowId: string, diagram: FlowDiagram): void {
      queryClient.setQueryData<FlowListResponse>(
        flowKeys.all,
        (response) =>
          response && {
            flows: response.flows.map((flow) => (flow.id === flowId ? { ...flow, diagram } : flow)),
          },
      );
    },
    /** Se o fluxo avisa, a permissão do celular é pedida aqui, com o app aberto. */
    turnOn: ({ id, diagram }: Flow) =>
      write<FlowRefusal>(async () => {
        const sendsNotices = diagram.nodes.some((node) => node.type === "notice-action");
        if (sendsNotices && !(await localNotifier.askPermission())) {
          throw new ValidationError("notices-not-allowed" satisfies FlowRefusal);
        }
        await changeActivity(id, true);
      }, flowKeys.all),
    /** Roda agora, de verdade. O que ele fez aparece nas execuções e nas listas. */
    runNow: (flowId: string, untilNodeId?: string) =>
      write<FlowRefusal>(
        () =>
          apiClient.flows[":flowId"].runs.$post({
            param: { flowId },
            json: { requestId: crypto.randomUUID(), ...(untilNodeId && { untilNodeId }) },
          }),
        flowRunKeys.all,
        taskKeys.all,
        ["milestones"],
        ["finances"],
      ),
    turnOff: (flowId: string) =>
      write<FlowRefusal>(() => changeActivity(flowId, false), flowKeys.all, flowRunKeys.all),
    remove: (flowId: string) =>
      write<FlowRefusal>(
        () => apiClient.flows[":flowId"].$delete({ param: { flowId } }),
        flowKeys.all,
        flowRunKeys.all,
      ),
  };
}
