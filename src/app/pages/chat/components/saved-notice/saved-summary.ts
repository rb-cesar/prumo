import type { ConfirmedPlan } from "@/controllers/chat.controller";
import { Money } from "@/helpers/money";

/** O que foi gravado, para a pessoa conferir: gastos e tarefas. */
export type SavedView = { title: string; lines: string[]; undoHint: string };

function titleOf({ expenses, tasks }: ConfirmedPlan): string {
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

function undoHintOf({ expenses, tasks }: ConfirmedPlan): string {
  const what = tasks.length === 0 ? "O gasto" : expenses.length === 0 ? "A tarefa" : "Cada um";
  return `Errou? ${what} se corrige ou se exclui na tela Tarefas; os gastos estão nas fechadas.`;
}

/** O aviso de "gravado" do chat. */
export function savedView(saved: ConfirmedPlan): SavedView {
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
