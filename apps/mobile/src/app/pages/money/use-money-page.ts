import { useState } from "react";
import { useTaskActions } from "@/app/components/organisms/complete-task-sheet";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useFinanceQueries } from "@/queries/finance.queries";
import { useTaskQueries } from "@/queries/task.queries";
import { moneyPageMapper } from "./money-page.mapper";

type OpenSheet =
  | { kind: "add" }
  | { kind: "detail"; transactionId: string }
  | { kind: "opening-balance" }
  | null;

export function useMoneyPage() {
  const [envelopeFilterId, setEnvelopeFilterId] = useState<string | null>(null);
  const [chosenSheet, setChosenSheet] = useState<OpenSheet>(null);
  const [hasDismissedBalancePrompt, setHasDismissedBalancePrompt] = useState(false);
  const [removalFailureText, setRemovalFailureText] = useState<string | null>(null);
  const finances = useFinanceQueries();
  const tasks = useTaskQueries();
  const taskActions = useTaskActions();

  const statuses = [finances.status, tasks.status];
  const status = statuses.includes("loading")
    ? "loading"
    : statuses.includes("error")
      ? "error"
      : "ready";

  const view =
    finances.finances === null || tasks.board === null
      ? null
      : moneyPageMapper.toView(finances.finances, tasks.board, envelopeFilterId);

  // BR-F05: enquanto não houver saldo inicial, a tela pede por conta própria, uma vez.
  const mustAskOpeningBalance = view?.needsOpeningBalance === true && !hasDismissedBalancePrompt;
  const openSheet: OpenSheet =
    chosenSheet ?? (mustAskOpeningBalance ? { kind: "opening-balance" } : null);

  async function removeTransaction(transactionId: string): Promise<void> {
    const outcome = await finances.remove(transactionId);
    setRemovalFailureText(outcome.ok ? null : failureMapper.toText(outcome.reason));
  }

  return {
    state: { status, openSheet, failureText: removalFailureText ?? taskActions.failureText },
    /** `null` enquanto carrega ou se não carregou. */
    view:
      view === null
        ? null
        : {
            ...view,
            /** O lançamento da folha de detalhe aberta. */
            detailRow:
              openSheet?.kind === "detail"
                ? (view.dayGroups
                    .flatMap((group) => group.rows)
                    .find((row) => row.id === openSheet.transactionId) ?? null)
                : null,
          },
    question: taskActions.question,
    controls: {
      /** Tocar no envelope filtra a lista; tocar de novo limpa o filtro (BR-F09). */
      toggleEnvelopeFilter: (envelopeId: string) =>
        setEnvelopeFilterId((current) => (current === envelopeId ? null : envelopeId)),
      openAddSheet: () => setChosenSheet({ kind: "add" }),
      openDetail: (transactionId: string) => setChosenSheet({ kind: "detail", transactionId }),
      openOpeningBalance: () => setChosenSheet({ kind: "opening-balance" }),
      closeSheet() {
        setChosenSheet(null);
        setHasDismissedBalancePrompt(true);
      },
      reload() {
        finances.reload();
        tasks.reload();
      },
    },
    actions: {
      removeTransaction(transactionId: string): void {
        void removeTransaction(transactionId);
      },
      /** BR-F10: tocar no círculo de uma tarefa a pagar ou a receber pergunta se lança. */
      completePayable(taskId: string): void {
        const task = tasks.board?.tasks.find((candidate) => candidate.id === taskId);
        if (task !== undefined) void taskActions.changeStage(task, "done");
      },
    },
  };
}
