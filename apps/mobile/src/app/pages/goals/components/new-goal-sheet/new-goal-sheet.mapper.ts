import { Money } from "@prumo/shared/helpers/money";
import type { Goal } from "@prumo/shared/schemas/goal.schema";

/** O que a pessoa preenche ao criar uma meta. */
export type NewGoalForm = {
  title: string;
  targetText: string;
  /** Opcional: vazio vale zero. */
  initialSavedText: string;
  /** `AAAA-MM-DD`. */
  dueDate: string;
};

/** Um valor que não se lê vira `NaN`, e o schema o recusa. */
const toCents = (amountText: string) => Money.parse(amountText)?.cents ?? Number.NaN;

function toRequest(goalId: string, form: NewGoalForm): Goal {
  return {
    id: goalId,
    title: form.title,
    targetInCents: toCents(form.targetText),
    initialSavedInCents: form.initialSavedText.trim() === "" ? 0 : toCents(form.initialSavedText),
    dueDate: form.dueDate,
  };
}

export const newGoalSheetMapper = { toRequest };
