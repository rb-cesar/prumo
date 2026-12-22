import { Money } from "@prumo/shared/helpers/money";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useFinanceQueries } from "@/queries/finance.queries";

const INVALID_AMOUNT_TEXT = "O valor não parece certo. Use um formato como 4.200,00.";

export function useOpeningBalanceSheet({ onClose }: { onClose: () => void }) {
  const finances = useFinanceQueries();
  const [amountText, setAmountText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    state: { isWriting: finances.isWriting },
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
        const outcome = await finances.saveOpeningBalance(amountInCents);
        if (outcome.ok) onClose();
        else if (outcome.reason === "invalid-amount") setErrorText(INVALID_AMOUNT_TEXT);
        else setErrorText(failureMapper.toText(outcome.reason));
      },
    },
  };
}
