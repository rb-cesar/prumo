import { useState } from "react";
import { useServicesController } from "@/controllers/_controller.context";
import { useSaveCycleReviewController } from "@/controllers/cycle.controller";

/** O que a pessoa preenche ao revisar o ciclo (BR-H06). */
export type ReviewForm = { worked: string; hindered: string; changeNext: string };

export function useReviewSheet({ onClose }: { onClose: () => void }) {
  const { cycleReviewService } = useServicesController();
  const saveReview = useSaveCycleReviewController(cycleReviewService);
  const [form, setForm] = useState<ReviewForm>({ worked: "", hindered: "", changeNext: "" });
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: { form, errorText },
    actions: {
      change(field: keyof ReviewForm, value: string) {
        setForm((current) => ({ ...current, [field]: value }));
      },
      /** BR-H06: revisa o ciclo de hoje; pelo menos uma resposta, e depois de salva não se edita. */
      async submit(): Promise<void> {
        const outcome = await saveReview.mutateAsync(form);
        if (outcome.ok) onClose();
        else setErrorText("Responda pelo menos uma pergunta para salvar a revisão.");
      },
    },
  };
}
