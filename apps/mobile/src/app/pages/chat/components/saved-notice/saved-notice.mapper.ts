import { Money } from "@prumo/shared/helpers/money";
import type { ChatConfirmationResponse } from "@prumo/shared/schemas/chat.schema";

/** O que foi gravado, para a pessoa conferir: gastos e tarefas. */
export type SavedView = { title: string; lines: string[]; undoHint: string };

function titleOf({ expenses, tasks }: ChatConfirmationResponse): string {
  const total = expenses.length + tasks.length;
  const whatWasSaved = [
    expenses.length === 0
      ? null
      : `${expenses.length} ${expenses.length === 1 ? "gasto" : "gastos"}`,
    tasks.length === 0 ? null : `${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"}`,
  ]
    .filter((part) => part !== null)
    .join(" e ");
  // "tarefa" é feminina; com um gasto no meio, vale o masculino.
  const savedWord = expenses.length === 0 ? "gravada" : "gravado";
  return `${whatWasSaved} ${total === 1 ? savedWord : `${savedWord}s`}.`;
}

function undoHintOf({ expenses, tasks }: ChatConfirmationResponse): string {
  if (tasks.length === 0) return "Errou? O gasto se exclui na tela Finanças, como os outros.";
  if (expenses.length === 0) return "Errou? A tarefa se exclui na tela Tarefas, como as outras.";
  return "Errou? O gasto se exclui na tela Finanças, e a tarefa na tela Tarefas.";
}

function toView(saved: ChatConfirmationResponse): SavedView {
  return {
    title: titleOf(saved),
    undoHint: undoHintOf(saved),
    lines: [
      ...saved.expenses.map(
        (expense) =>
          `${expense.description} · ${Money.ofCents(expense.amountInCents).format()} · hoje`,
      ),
      ...saved.tasks.map((task) => task.title),
    ],
  };
}

/** O aviso de "gravado" do chat. */
export const savedNoticeMapper = { toView };
