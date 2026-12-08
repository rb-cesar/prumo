import { useState } from "react";
import { useServicesController } from "@/controllers/_controller.context";
import {
  useContributeToGoalController,
  useRemoveGoalController,
} from "@/controllers/goal.controller";
import { Money } from "@/helpers/money";

const INVALID_AMOUNT_TEXT = "O valor não parece certo. Use um formato como 120,50.";

/** O aporte e a exclusão em dois passos de uma meta. */
export function useGoalCard(goalId: string) {
  const { goalService, generateId } = useServicesController();
  const contributeToGoal = useContributeToGoalController(goalService);
  const removeGoal = useRemoveGoalController(goalService);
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
    const outcome = await contributeToGoal.mutateAsync({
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
      remove: () => removeGoal.mutate(goalId),
    },
  };
}
