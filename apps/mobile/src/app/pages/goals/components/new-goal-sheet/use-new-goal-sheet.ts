import { generateId } from "@prumo/shared/helpers/ids";
import { useState } from "react";
import { useGoalQueries } from "@/queries/goal.queries";
import { type NewGoalForm, newGoalSheetMapper } from "./new-goal-sheet.mapper";

const EMPTY_FORM: NewGoalForm = { title: "", targetText: "", initialSavedText: "", dueDate: "" };

function describeFailure(reason: string): string {
  if (reason === "title-required") return "Escreva o nome da meta.";
  if (reason === "invalid-target") {
    return "O valor da meta não parece certo. Use um formato como 5.000,00.";
  }
  if (reason === "invalid-initial-saved") {
    return "O valor que você já tem não parece certo. Deixe vazio se não tem nada.";
  }
  if (reason === "invalid-due-date") return "Escolha o prazo da meta.";
  if (reason === "due-date-in-past") return "O prazo precisa ser hoje ou depois.";
  return "Não foi possível falar com o servidor. Confira a internet e tente de novo.";
}

export function useNewGoalSheet({ onClose }: { onClose: () => void }) {
  const goals = useGoalQueries();
  /** O mesmo enquanto a folha está aberta: tentar de novo após uma falha não cria duas metas. */
  const [goalId] = useState(generateId);
  const [form, setForm] = useState<NewGoalForm>(EMPTY_FORM);
  const [errorText, setErrorText] = useState<string | null>(null);

  async function submit(): Promise<void> {
    const outcome = await goals.create(newGoalSheetMapper.toRequest(goalId, form));
    if (outcome.ok) onClose();
    else setErrorText(describeFailure(outcome.reason));
  }

  return {
    state: { isWriting: goals.isWriting },
    view: { form, errorText },
    actions: {
      change<Field extends keyof NewGoalForm>(field: Field, value: NewGoalForm[Field]) {
        setForm((current) => ({ ...current, [field]: value }));
      },
      submit,
    },
  };
}
