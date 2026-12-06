import { useState } from "react";
import { useServicesController } from "@/controllers/_controller.context";
import {
  useCreateExpenseController,
  useCreateIncomeController,
} from "@/controllers/transaction.controller";
import { Money } from "@/helpers/money";
import type { TransactionRefusal } from "@/schemas/transaction.schema";

/** O que a pessoa preenche ao registrar um gasto ou uma receita. */
export type NewTransactionForm = {
  kind: "expense" | "income";
  amountText: string;
  description: string;
  envelopeId: string;
};

export type EnvelopeOption = { id: string; name: string };

function describeFailure(reason: TransactionRefusal | "amount-not-a-number"): string {
  if (reason === "amount-not-a-number" || reason === "invalid-amount") {
    return "O valor não parece certo. Use um formato como 120,50.";
  }
  if (reason === "description-required") return "Escreva uma descrição curta.";
  if (reason === "expense-needs-envelope") return "Escolha o envelope do gasto.";
  return "Não foi possível salvar o lançamento.";
}

type AddTransactionSheetOptions = { envelopeOptions: EnvelopeOption[]; onClose: () => void };

export function useAddTransactionSheet({ envelopeOptions, onClose }: AddTransactionSheetOptions) {
  const { transactionService, generateId } = useServicesController();
  const createExpense = useCreateExpenseController(transactionService);
  const createIncome = useCreateIncomeController(transactionService);
  const [form, setForm] = useState<NewTransactionForm>({
    kind: "expense",
    amountText: "",
    description: "",
    envelopeId: envelopeOptions[0]?.id ?? "",
  });
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: { form, errorText, isExpense: form.kind === "expense" },
    actions: {
      change<Field extends keyof NewTransactionForm>(
        field: Field,
        value: NewTransactionForm[Field],
      ) {
        setForm((current) => ({ ...current, [field]: value }));
      },
      /** BR-F03: a data é sempre a de hoje. */
      async submit(): Promise<void> {
        const amountInCents = Money.parse(form.amountText)?.cents ?? null;
        if (amountInCents === null) {
          setErrorText(describeFailure("amount-not-a-number"));
          return;
        }
        const request = { id: generateId(), amountInCents, description: form.description };
        const outcome =
          form.kind === "expense"
            ? await createExpense.mutateAsync({
                ...request,
                envelopeId: form.envelopeId === "" ? null : form.envelopeId,
              })
            : await createIncome.mutateAsync(request);
        if (outcome.ok) onClose();
        else setErrorText(describeFailure(outcome.reason));
      },
    },
  };
}
