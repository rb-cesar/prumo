import { Money } from "../../../../helpers/money";
import type { ConfirmedPlan } from "../../../../services/chat.service";

/** O que foi gravado, para a pessoa conferir: gastos e tarefas. */
export type SavedView = { title: string; lines: string[]; undoHint: string };

/** O aviso de "gravado" do chat. */
export class SavedSummary {
  private readonly saved: ConfirmedPlan;

  constructor(saved: ConfirmedPlan) {
    this.saved = saved;
  }

  toView(): SavedView {
    const { expenses, tasks } = this.saved;
    return {
      title: this.title,
      undoHint: this.undoHint,
      lines: [
        ...expenses.map(
          (expense) =>
            `${expense.description} · ${Money.ofCents(expense.amountInCents).format()} · hoje`,
        ),
        ...tasks.map((task) => task.title),
      ],
    };
  }

  private get title(): string {
    const { expenses, tasks } = this.saved;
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

  private get undoHint(): string {
    const { expenses, tasks } = this.saved;
    if (tasks.length === 0) return "Errou? O gasto se exclui na tela Finanças, como os outros.";
    if (expenses.length === 0) return "Errou? A tarefa se exclui na tela Tarefas, como as outras.";
    return "Errou? O gasto se exclui na tela Finanças, e a tarefa na tela Tarefas.";
  }
}
