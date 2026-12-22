import type { SaveCycleReviewRequest } from "@prumo/shared/schemas/cycle.schema";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useCycleReviewQueries } from "@/queries/cycle.queries";

/** O que a pessoa preenche ao revisar o ciclo (BR-H06). */
export type ReviewForm = SaveCycleReviewRequest;

export function useReviewSheet({ onClose }: { onClose: () => void }) {
  const review = useCycleReviewQueries();
  const [form, setForm] = useState<ReviewForm>({ worked: "", hindered: "", changeNext: "" });
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    state: { isWriting: review.isWriting },
    view: { form, errorText },
    actions: {
      change(field: keyof ReviewForm, value: string) {
        setForm((current) => ({ ...current, [field]: value }));
      },
      /** BR-H06: revisa o ciclo de hoje; pelo menos uma resposta, e depois de salva não se edita. */
      async submit(): Promise<void> {
        const outcome = await review.save(form);
        if (outcome.ok) onClose();
        else if (outcome.reason === "review-needs-an-answer") {
          setErrorText("Responda pelo menos uma pergunta para salvar a revisão.");
        } else setErrorText(failureMapper.toText(outcome.reason));
      },
    },
  };
}
