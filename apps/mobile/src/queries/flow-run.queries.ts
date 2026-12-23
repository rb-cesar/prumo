/*
 * O que os fluxos fizeram e o que espera o ok da pessoa. Quem os roda é a API; o app só pergunta.
 */

import type { FlowRefusal, StepAnswer } from "@prumo/shared/schemas/flow.schema";
import { useQuery } from "@tanstack/react-query";
import { localDayOf } from "../helpers/local-moment";
import { localToday } from "../helpers/local-today";
import { apiClient } from "../infra/api-client";
import { STALE_TIME_IN_MS, statusOf, useWriteQueries } from "./_queries.base";
import { AUTOMATION_KEYS, flowRunKeys } from "./automation-keys";
import { taskKeys } from "./task.queries";

export function useFlowRunQueries() {
  const { write, isWriting } = useWriteQueries();
  const query = useQuery({
    queryKey: flowRunKeys.all,
    queryFn: async () => (await apiClient["flow-runs"].$get()).json(),
    staleTime: STALE_TIME_IN_MS,
    // Um fluxo pode andar sozinho, pelo relógio, com a tela aberta.
    refetchInterval: STALE_TIME_IN_MS,
  });
  const today = query.data?.today ?? localToday();
  const recentRuns = query.data?.recentRuns ?? [];
  const answer = (given: StepAnswer, stepIds: string[]) =>
    write<FlowRefusal>(
      () => apiClient["flow-runs"].answers.$post({ json: { answer: given, stepIds } }),
      ...AUTOMATION_KEYS,
      taskKeys.all,
      ["milestones"],
      ["finances"],
    );

  return {
    status: statusOf(query),
    today,
    recentRuns,
    /** As de hoje que já terminaram, bem ou mal. */
    finishedToday: recentRuns.filter(
      ({ run }) =>
        (run.status === "done" || run.status === "failed") && localDayOf(run.startedAt) === today,
    ),
    runsAwaitingApproval: query.data?.runsAwaitingApproval ?? [],
    isWriting,
    approve: (stepId: string) => answer("approve", [stepId]),
    refuse: (stepId: string) => answer("refuse", [stepId]),
    /** Tenta de novo só os passos que falharam. */
    retry: (stepIds: string[]) => answer("retry", stepIds),
  };
}
