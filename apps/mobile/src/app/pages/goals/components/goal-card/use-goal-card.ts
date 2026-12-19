import { generateId } from "@prumo/shared/helpers/ids";
import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { useGoalController } from "@/controllers/goal.controller";

const INVALID_AMOUNT_TEXT = "O valor não parece certo. Use um formato como 120,50.";

/** O aporte e a exclusão em dois passos de uma meta. */
export function useGoalCard(goalId: string) {
  const goals = useGoalController();
  const [amountText, setAmountText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  /** Lê o que foi digitado; quem decide se o aporte vale é o service. */
  async function contribute(): Promise<void> {
    const amountInCents = Money.parse(amountText)?.cents ?? null;
    if (amountInCents === null) {
      setErrorText(INVALID_AMOUNT_TEXT);
      return;
    }
    const outcome = await goals.contribute({
      goalId,
      transactionId: generateId(),
      amountInCents,
    });
    if (outcome.ok) setAmountText("");
    setErrorText(outcome.ok ? null : INVALID_AMOUNT_TEXT);
  }

  return {
    view: { amountText, errorText, isConfirmingRemoval },
    actions: {
      changeAmount: setAmountText,
      contribute,
      askRemoval: () => setIsConfirmingRemoval(true),
      remove: () => void goals.remove(goalId),
    },
  };
}
