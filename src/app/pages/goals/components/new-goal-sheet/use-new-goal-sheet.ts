import { useState } from "react";
import { useServicesController } from "@/controllers/_controller.context";
import { useCreateGoalController } from "@/controllers/goal.controller";
import { Money } from "@/helpers/money";
import type { GoalRefusal } from "@/schemas/goal.schema";

/** O que a pessoa preenche ao criar uma meta. */
export type NewGoalForm = {
  title: string;
  targetText: string;
  /** Opcional: vazio vale zero. */
  initialSavedText: string;
  /** `AAAA-MM-DD`. */
  dueDate: string;
};

const EMPTY_FORM: NewGoalForm = { title: "", targetText: "", initialSavedText: "", dueDate: "" };

type Refusal = GoalRefusal | "target-not-a-number" | "initial-saved-not-a-number";

function describeFailure(reason: Refusal): string {
  if (reason === "title-required") return "Escreva o nome da meta.";
  if (reason === "target-not-a-number" || reason === "invalid-target") {
    return "O valor da meta não parece certo. Use um formato como 5.000,00.";
  }
  if (reason === "initial-saved-not-a-number" || reason === "invalid-initial-saved") {
    return "O valor que você já tem não parece certo. Deixe vazio se não tem nada.";
  }
  if (reason === "invalid-due-date") return "Escolha o prazo da meta.";
  if (reason === "due-date-in-past") return "O prazo precisa ser hoje ou depois.";
  return "Não foi possível salvar a meta.";
}

export function useNewGoalSheet({ onClose }: { onClose: () => void }) {
  const { goalService, generateId } = useServicesController();
  const createGoal = useCreateGoalController(goalService);
  const [form, setForm] = useState<NewGoalForm>(EMPTY_FORM);
  const [errorText, setErrorText] = useState<string | null>(null);

  /** Lê o que foi digitado; quem decide se a meta vale é o service. */
  async function submit(): Promise<void> {
    const targetInCents = Money.parse(form.targetText)?.cents ?? null;
    if (targetInCents === null) {
      setErrorText(describeFailure("target-not-a-number"));
      return;
    }
    const initialSavedInCents =
      form.initialSavedText.trim() === "" ? 0 : (Money.parse(form.initialSavedText)?.cents ?? null);
    if (initialSavedInCents === null) {
      setErrorText(describeFailure("initial-saved-not-a-number"));
      return;
    }
    const outcome = await createGoal.mutateAsync({
      id: generateId(),
      title: form.title,
      targetInCents,
      initialSavedInCents,
      dueDate: form.dueDate,
    });
    if (outcome.ok) onClose();
    else setErrorText(describeFailure(outcome.reason));
  }

  return {
    view: { form, errorText },
    actions: {
      change<Field extends keyof NewGoalForm>(field: Field, value: NewGoalForm[Field]) {
        setForm((current) => ({ ...current, [field]: value }));
      },
      submit,
    },
  };
}
