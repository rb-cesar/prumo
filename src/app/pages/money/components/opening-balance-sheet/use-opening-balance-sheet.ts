import { useState } from "react";
import { useFinanceController } from "@/controllers/finance.controller";
import { Money } from "@/helpers/money";

const INVALID_AMOUNT_TEXT = "O valor não parece certo. Use um formato como 4.200,00.";

export function useOpeningBalanceSheet({ onClose }: { onClose: () => void }) {
  const finance = useFinanceController();
  const [amountText, setAmountText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: { amountText, errorText },
    actions: {
      changeAmount: setAmountText,
      /** BR-F05: o saldo inicial pode ser zero, nunca negativo. */
      async submit(): Promise<void> {
        const amountInCents = Money.parse(amountText)?.cents ?? null;
        if (amountInCents === null) {
          setErrorText(INVALID_AMOUNT_TEXT);
          return;
        }
        const outcome = await finance.saveOpeningBalance(amountInCents);
        if (outcome.ok) onClose();
        else setErrorText(INVALID_AMOUNT_TEXT);
      },
    },
  };
}
