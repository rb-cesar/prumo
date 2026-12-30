/*
 * O que as telas pedem à API sobre fluxos: a lista, as execuções, gravar o desenho, ensaiar e rodar.
 */

import { SerialQueue } from "@prumo/shared/helpers/serial-queue";
import type { FlowRefusal, RecordedRun, StepAnswer } from "@prumo/shared/schemas/flow.schema";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import type { Flow, FlowDiagram, FlowPlan, RehearsedDiagram } from "trama-engine/editor";
import { handleError } from "../helpers/handle-error";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";

export const flowKeys = { all: ["flows"] as const, runs: ["flow-runs"] as const };

/** O desenho vai inteiro a cada gravação: uma de cada vez, para a última ser a que vale. */
const saving = new SerialQueue();

export function useFlowQueries() {
  const { write, isWriting } = useWriteQueries();
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: flowKeys.all,
    queryFn: async () => (await apiClient.flows.$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
  const runs = useQuery({
    queryKey: flowKeys.runs,
    queryFn: async () => (await apiClient["flow-runs"].$get()).json(),
    staleTime: STALE_TIME_IN_MS,
  });
  const flows = (list.data?.flows ?? []) as Flow[];
  const writeFlow = (work: () => Promise<unknown>) =>
    write<FlowRefusal>(work, flowKeys.all, flowKeys.runs);

  return {
    status: statusOf(list),
    flows,
    detailOf: (flowId: string) => flows.find((flow) => flow.id === flowId) ?? null,
    recentRuns: (runs.data?.recentRuns ?? []) as RecordedRun[],
    waitingRuns: (runs.data?.runsAwaitingApproval ?? []) as RecordedRun[],
    isWriting,
    reload: () => {
      void list.refetch();
      void runs.refetch();
    },
    /** Devolve o id do fluxo novo, que nasce vazio e desligado. */
    async create(name: string) {
      const id = randomUUID();
      const outcome = await writeFlow(() => apiClient.flows.$post({ json: { id, name } }));
      return outcome.ok ? { ok: true as const, id } : outcome;
    },
    /** O plano aceito no chat: o servidor monta o fluxo inteiro e, se pedido, liga. */
    createFromPlan: (id: string, plan: FlowPlan, isOn: boolean) =>
      writeFlow(() => apiClient["flow-plans"].$post({ json: { id, plan, isOn } })),
    /** A tela muda na hora; se o servidor recusar, volta ao que está gravado. */
    async edit(flowId: string, change: { name?: string; diagram?: FlowDiagram }) {
      queryClient.setQueryData<{ flows: Flow[] }>(flowKeys.all, (data) =>
        data
          ? { flows: data.flows.map((one) => (one.id === flowId ? { ...one, ...change } : one)) }
          : data,
      );
      const outcome = await saving.add(() =>
        writeFlow(() => apiClient.flows[":flowId"].$patch({ param: { flowId }, json: change })),
      );
      if (!outcome.ok) await queryClient.invalidateQueries({ queryKey: flowKeys.all });
      return outcome;
    },
    setActive: (flowId: string, isOn: boolean) =>
      writeFlow(() =>
        apiClient.flows[":flowId"].activity.$put({ param: { flowId }, json: { isOn } }),
      ),
    remove: (flowId: string) =>
      writeFlow(() => apiClient.flows[":flowId"].$delete({ param: { flowId } })),
    run: (flowId: string) =>
      writeFlow(() =>
        apiClient.flows[":flowId"].runs.$post({
          param: { flowId },
          json: { requestId: randomUUID() },
        }),
      ),
    /** Roda o código e as leituras; nada é gravado nem criado. */
    rehearse: (diagram: FlowDiagram) =>
      handleError(async () => {
        const response = await apiClient["flow-rehearsals"].$post({ json: { diagram } });
        return (await response.json()) as RehearsedDiagram;
      }),
    answer: (answer: StepAnswer, stepIds: string[]) =>
      writeFlow(() => apiClient["flow-runs"].answers.$post({ json: { answer, stepIds } })),
  };
}
