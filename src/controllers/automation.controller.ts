/*
 * A automação em funcionamento (ADR 0012): quem põe o motor para andar, o que ele fez e o que espera o
 * ok da pessoa.
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { localDayOf } from "../helpers/local-moment";
import { SystemClock } from "../infra/system-clock";
import type { FlowRefusal } from "../schemas/flow.schema";
import { AutomationService } from "../services/automation.service";
import { FlowHistoryService } from "../services/flow-history.service";
import { useWriteController } from "./_controller.base";
import { taskKeys, tasksQuery } from "./task.controller";

export type { RecordedRun, RecordedStep } from "../services/flow-history.service";

/** Um só no app inteiro: a fila dele é o que impede dois passos ao mesmo tempo. */
export const automationService = new AutomationService();
const flowHistoryService = new FlowHistoryService();
const clock = new SystemClock();

/** De quanto em quanto tempo o motor olha o relógio com o app aberto. */
const TICK_MILLISECONDS = 30_000;

export const flowRunKeys = {
  all: ["flow-runs"] as const,
  recent: ["flow-runs", "recent"] as const,
  approvals: ["flow-runs", "approvals"] as const,
};

/**
 * Mantém os fluxos andando enquanto o app está aberto: ao abrir, ao voltar para ele, a cada mudança nas
 * tarefas e a cada meio minuto. Usado uma vez, na raiz do app.
 */
export function useAutomationRunnerController(): void {
  const queryClient = useQueryClient();
  // Toda gravação de tarefa faz esta consulta ser lida de novo: é o aviso de que algo aconteceu.
  const { dataUpdatedAt } = useQuery(tasksQuery());

  useEffect(() => {
    async function catchUp(): Promise<void> {
      try {
        if (!(await automationService.catchUp())) return;
        await Promise.all(
          [taskKeys.all, flowRunKeys.all].map((queryKey) =>
            queryClient.invalidateQueries({ queryKey }),
          ),
        );
      } catch (error) {
        // O que não deu certo agora continua guardado: a próxima passada tenta de novo.
        console.error(error);
      }
    }
    const catchUpIfVisible = () => {
      if (document.visibilityState === "visible") void catchUp();
    };

    if (dataUpdatedAt > 0) void catchUp();
    const timer = setInterval(catchUpIfVisible, TICK_MILLISECONDS);
    document.addEventListener("visibilitychange", catchUpIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", catchUpIfVisible);
    };
  }, [queryClient, dataUpdatedAt]);
}

/** O que os fluxos fizeram, do mais novo para o mais antigo, e o que se faz com um passo. */
export function useFlowRunController() {
  const write = useWriteController();
  const recent = useQuery({
    queryKey: flowRunKeys.recent,
    queryFn: () => flowHistoryService.listRecent(),
  });
  const approvals = useQuery({
    queryKey: flowRunKeys.approvals,
    queryFn: () => flowHistoryService.listAwaitingApproval(),
  });
  const today = clock.today();
  const recentRuns = recent.data ?? [];
  const answer = (work: () => Promise<void>) =>
    write<FlowRefusal>(work, flowRunKeys.all, taskKeys.all);

  return {
    status: recent.isPending ? "loading" : recent.isError ? "error" : "ready",
    today,
    recentRuns,
    /** As de hoje que já terminaram, bem ou mal. */
    finishedToday: recentRuns.filter(
      ({ run }) =>
        (run.status === "done" || run.status === "failed") && localDayOf(run.startedAt) === today,
    ),
    runsAwaitingApproval: approvals.data ?? [],
    approve: (stepId: string) => answer(() => automationService.approve(stepId)),
    refuse: (stepId: string) => answer(() => automationService.refuse(stepId)),
    retry: (stepIds: readonly string[]) => answer(() => automationService.retry(stepIds)),
  } as const;
}
