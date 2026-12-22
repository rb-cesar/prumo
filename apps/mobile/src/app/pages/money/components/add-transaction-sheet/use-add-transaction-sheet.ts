import { generateId } from "@prumo/shared/helpers/ids";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useFinanceQueries } from "@/queries/finance.queries";
import { addTransactionSheetMapper, type NewTransactionForm } from "./add-transaction-sheet.mapper";

export type EnvelopeOption = { id: string; name: string };

const REFUSAL_TEXTS: Record<string, string> = {
  "invalid-amount": "O valor não parece certo. Use um formato como 120,50.",
  "description-required": "Escreva uma descrição curta.",
  "expense-needs-envelope": "Escolha o envelope do gasto.",
};

type AddTransactionSheetOptions = { envelopeOptions: EnvelopeOption[]; onClose: () => void };

export function useAddTransactionSheet({ envelopeOptions, onClose }: AddTransactionSheetOptions) {
  const finances = useFinanceQueries();
  /** O mesmo enquanto a folha está aberta: tentar de novo não lança duas vezes. */
  const [transactionId] = useState(generateId);
  const [form, setForm] = useState<NewTransactionForm>({
    kind: "expense",
    amountText: "",
    description: "",
    envelopeId: envelopeOptions[0]?.id ?? "",
  });
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    state: { isWriting: finances.isWriting },
    view: { form, errorText, isExpense: form.kind === "expense" },
    actions: {
      change<Field extends keyof NewTransactionForm>(
        field: Field,
        value: NewTransactionForm[Field],
      ) {
        setForm((current) => ({ ...current, [field]: value }));
      },
      /** BR-F03: a data é sempre a de hoje, dada pela API. */
      async submit(): Promise<void> {
        const request = addTransactionSheetMapper.toRequest(transactionId, form);
        const outcome = await finances.create(request);
        if (outcome.ok) onClose();
        else setErrorText(REFUSAL_TEXTS[outcome.reason] ?? failureMapper.toText(outcome.reason));
      },
    },
  };
}
