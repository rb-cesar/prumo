import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AppActions } from "../../actions/app-actions";
import { Ledger } from "../../domain/finance/ledger";
import type { Task, TaskStage } from "../../domain/tasks/task";
import type { CompletionContext, TaskCompletion } from "../../domain/tasks/task-completion";
import { TaskStageChange } from "../../domain/tasks/task-stage-change";
import type { IdGenerator } from "../../helpers/ids";
import { tasksKeys } from "../../repositories/tasks";
import { type TransactionsRepository, transactionsKeys } from "../../repositories/transactions";
import { type FinanceSnapshot, financeSnapshotQuery } from "../queries/finance-snapshot";

export type CompleteTaskDeps = {
  actions: AppActions;
  transactions: TransactionsRepository;
  generateId: IdGenerator;
};

/** A pergunta aberta: "lançar no financeiro?". Guarda a tarefa e o que a folha precisa mostrar. */
export type PendingCompletion = {
  task: Task;
  completion: TaskCompletion;
  context: CompletionContext;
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
    ledger: new Ledger(snapshot.transactions),
    openingBalanceInCents: snapshot.openingBalanceInCents ?? 0,
  };
}

/**
 * Mudar a etapa de uma tarefa de qualquer tela: guarda a pergunta aberta (`TaskStageChange` diz
 * quando há o que perguntar) e pede a action. Ao terminar, atualiza as consultas das tarefas e do
 * financeiro, então uma tela atualiza a outra.
 */
export function useCompleteTask({ actions, transactions, generateId }: CompleteTaskDeps) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<PendingCompletion | null>(null);

  const applyStageChange = useMutation({
    mutationFn: async ({ task, stage, choice }: StageRequest) => {
      const posting =
        choice?.kind === "post"
          ? { transactionId: generateId(), envelopeId: choice.envelopeId }
          : null;
      const result = await actions.tasks.run("changeTaskStage", {
        taskId: task.id,
        stage,
        posting,
      });
      if (!result.ok) throw new Error(`Mudança de etapa recusada: ${result.reason}`);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: tasksKeys.all }),
        queryClient.invalidateQueries({ queryKey: transactionsKeys.all }),
      ]),
  });

  /** Concluir uma tarefa com valor abre a pergunta; qualquer outra mudança vale na hora. */
  async function changeStage(task: Task, stage: TaskStage): Promise<void> {
    const completion = TaskStageChange.of(task, stage).completionToAsk;
    if (completion === null) {
      await applyStageChange.mutateAsync({ task, stage, choice: null });
      return;
    }

    const snapshot = await queryClient.fetchQuery({
      ...financeSnapshotQuery(transactions),
      staleTime: 0,
    });
    setPending({
      task,
      completion,
      context: contextOf(snapshot),
      envelopeOptions: snapshot.envelopes.map(({ id, name }) => ({ id, name })),
    });
  }

  async function confirm(choice: CompletionChoice): Promise<void> {
    if (pending === null) return;
    setPending(null);
    await applyStageChange.mutateAsync({ task: pending.task, stage: "done", choice });
  }

  function cancel(): void {
    setPending(null);
  }

  return { pending, changeStage, confirm, cancel };
}
