import { generateId } from "@prumo/shared/helpers/ids";
import type {
  ListedTask,
  TaskCompletion,
  TaskPlacement,
  TaskStageRequest,
} from "@prumo/shared/schemas/task.schema";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useTaskQueries } from "@/queries/task.queries";

/** O que a pessoa decidiu na folha: só concluir, ou lançar (com o envelope, no gasto). */
export type CompletionChoice =
  | { kind: "only-complete" }
  | { kind: "post"; envelopeId: string | null };

type ActedTask = Pick<ListedTask, "id" | "stage" | "money">;

/** A pergunta aberta. O id do lançamento é o mesmo se a pessoa tentar de novo. */
type OpenQuestion = {
  completion: TaskCompletion;
  transactionId: string;
  errorText: string | null;
};

/** O que se faz com uma tarefa em qualquer tela. */
export function useTaskActions() {
  const tasks = useTaskQueries();
  const [question, setQuestion] = useState<OpenQuestion | null>(null);
  const [failureText, setFailureText] = useState<string | null>(null);

  function report(outcome: { ok: true } | { ok: false; reason: string }): string | null {
    const text = outcome.ok ? null : failureMapper.toText(outcome.reason);
    setFailureText(text);
    return text;
  }

  /** Concluir uma tarefa com valor pergunta antes; o resto vale na hora. */
  async function changeStage(task: ActedTask, stage: TaskStageRequest["stage"]): Promise<void> {
    if (task.stage === stage) return;
    if (stage === "done" && task.money !== null) {
      const outcome = await tasks.readCompletion(task.id);
      if (!outcome.ok) {
        report(outcome);
        return;
      }
      const { completion } = outcome.data;
      if (completion !== null) {
        setFailureText(null);
        setQuestion({ completion, transactionId: generateId(), errorText: null });
        return;
      }
    }
    report(await tasks.changeStage(task.id, { stage, posting: null }));
  }

  async function choose(choice: CompletionChoice): Promise<void> {
    if (question === null) return;
    const { completion, transactionId } = question;
    const posting =
      choice.kind === "post" ? { transactionId, envelopeId: choice.envelopeId } : null;
    const outcome = await tasks.changeStage(completion.taskId, { stage: "done", posting });
    const errorText = outcome.ok ? null : failureMapper.toText(outcome.reason);
    setQuestion((open) => (open === null || errorText === null ? null : { ...open, errorText }));
  }

  return {
    /** As propriedades da folha "lançar no financeiro?"; `null` quando não há o que perguntar. */
    question:
      question === null
        ? null
        : {
            completion: question.completion,
            errorText: question.errorText,
            isWriting: tasks.isWriting,
            onChoose: choose,
            onCancel: () => setQuestion(null),
          },
    /** O último toque que não deu certo. */
    failureText,
    changeStage,
    /** BR-T03: tocar no círculo conclui a aberta e reabre a feita. */
    toggleDone: (task: ActedTask) => changeStage(task, task.stage === "done" ? "todo" : "done"),
    place: async (taskId: string, placement: TaskPlacement) => {
      report(await tasks.place(taskId, placement));
    },
    remove: async (taskId: string) => {
      report(await tasks.remove(taskId));
    },
  };
}
