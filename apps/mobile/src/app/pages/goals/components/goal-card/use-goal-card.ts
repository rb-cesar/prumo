import { generateId } from "@prumo/shared/helpers/ids";
import { useState } from "react";
import { useGoalQueries } from "@/queries/goal.queries";
import { goalCardMapper } from "./goal-card.mapper";

const UNAVAILABLE_TEXT =
  "Não foi possível falar com o servidor. Confira a internet e tente de novo.";

function describeFailure(reason: string): string {
  if (reason === "invalid-amount") {
    return "O valor não parece certo. Use um formato como 120,50.";
  }
  if (reason === "goal-not-found") return "Essa meta não existe mais.";
  return UNAVAILABLE_TEXT;
}

/** O aporte e a exclusão em dois passos de uma meta. */
export function useGoalCard(goalId: string) {
  const goals = useGoalQueries();
  const [amountText, setAmountText] = useState("");
  /** Só muda depois de gravar: tentar de novo após uma falha não guarda duas vezes. */
  const [transactionId, setTransactionId] = useState(generateId);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  async function contribute(): Promise<void> {
    const request = goalCardMapper.toRequest({ transactionId, amountText });
    const outcome = await goals.contribute(goalId, request);
    if (outcome.ok) {
      setAmountText("");
      setTransactionId(generateId());
    }
    setErrorText(outcome.ok ? null : describeFailure(outcome.reason));
  }

  async function remove(): Promise<void> {
    const outcome = await goals.remove(goalId);
    setErrorText(outcome.ok ? null : describeFailure(outcome.reason));
  }

  return {
    state: { isWriting: goals.isWriting },
    view: { amountText, errorText, isConfirmingRemoval },
    actions: {
      changeAmount: setAmountText,
      contribute,
      askRemoval: () => setIsConfirmingRemoval(true),
      remove,
    },
  };
}
