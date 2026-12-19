/*
 * Mudar a etapa de uma tarefa, usado por qualquer tela.
 */

import { generateId } from "@prumo/shared/helpers/ids";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { SystemClock } from "../infra/system-clock";
import type { Task, TaskStage } from "../schemas/task.schema";
import {
  type CompletionContext,
  type CompletionEffect,
  type TaskCompletion,
  TaskCompletionService,
} from "../services/task-completion.service";
import { TaskStageChangeService } from "../services/task-stage-change.service";
import { taskKeys } from "./task.controller";
import {
  type FinanceSnapshot,
  financeSnapshotQuery,
  transactionKeys,
} from "./transaction.controller";

export type { EnvelopeStatus } from "../services/ledger.service";
export type { CompletionEffect } from "../services/task-completion.service";

const stageChangeService = new TaskStageChangeService();
const taskCompletionService = new TaskCompletionService();
const clock = new SystemClock();

/** A pergunta aberta: "lançar no financeiro?". Guarda a tarefa e o que a folha precisa mostrar. */
export type PendingCompletion = {
  task: Task;
  completion: TaskCompletion;
  /** O que o lançamento mudaria com o envelope dado; `null` no gasto ainda sem envelope. */
  effectOf: (envelopeId: string | null) => CompletionEffect | null;
  envelopeOptions: Array<{ id: string; name: string }>;
};

/** O que a pessoa decidiu na folha: só concluir, ou lançar (com o envelope, no gasto). */
export type CompletionChoice =
  | { kind: "only-complete" }
  | { kind: "post"; envelopeId: string | null };

type StageRequest = { task: Task; stage: TaskStage; choice: CompletionChoice | null };

function contextOf(snapshot: FinanceSnapshot): CompletionContext {
  return {
    envelopes: snapshot.envelopes,
    transactions: snapshot.transactions,
    openingBalanceInCents: snapshot.openingBalanceInCents ?? 0,
  };
}

/**
 * Guarda a pergunta aberta (o service diz quando há o que perguntar) e pede a mudança. Ao terminar,
 * atualiza as consultas das tarefas e do financeiro, então uma tela atualiza a outra.
 */
export function useTaskStageChangeController() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<PendingCompletion | null>(null);

  const applyStageChange = useMutation({
    mutationFn: ({ task, stage, choice }: StageRequest) => {
      const posting =
        choice?.kind === "post"
          ? { transactionId: generateId(), envelopeId: choice.envelopeId }
          : null;
      return stageChangeService.change({ taskId: task.id, stage, posting });
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: taskKeys.all }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
      ]),
  });

  /** Concluir uma tarefa com valor abre a pergunta; qualquer outra mudança vale na hora. */
  async function changeStage(task: Task, stage: TaskStage): Promise<void> {
    const completion = stageChangeService.completionToAsk(task, stage);
    if (completion === null) {
      await applyStageChange.mutateAsync({ task, stage, choice: null });
      return;
    }

    const snapshot = await queryClient.fetchQuery({ ...financeSnapshotQuery(), staleTime: 0 });
    const context = contextOf(snapshot);
    setPending({
      task,
      completion,
      effectOf: (envelopeId) =>
        taskCompletionService.effectOn(completion, context, envelopeId, clock.today()),
      envelopeOptions: snapshot.envelopes.map(({ id, name }) => ({ id, name })),
    });
  }

  /** O toque no círculo: conclui a tarefa aberta e reabre a feita. */
  function toggleDone(task: Task): Promise<void> {
    return changeStage(task, stageChangeService.toggledStage(task));
  }

  async function confirm(choice: CompletionChoice): Promise<void> {
    if (pending === null) return;
    setPending(null);
    await applyStageChange.mutateAsync({ task: pending.task, stage: "done", choice });
  }

  function cancel(): void {
    setPending(null);
  }

  return { pending, changeStage, toggleDone, confirm, cancel };
}
