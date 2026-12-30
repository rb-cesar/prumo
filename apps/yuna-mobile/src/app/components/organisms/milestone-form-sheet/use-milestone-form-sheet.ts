import { generateId } from "@prumo/shared/helpers/ids";
import type { Milestone, MilestoneRefusal } from "@prumo/shared/schemas/milestone.schema";
import { useState } from "react";
import { failureMapper } from "@/app/shared/failure.mapper";
import { useMilestoneQueries } from "@/queries/milestone.queries";

export type MilestoneFormSheetProps = {
  /** O milestone que se edita; sem ele, cria-se um. */
  milestone?: Milestone;
  onClose: () => void;
  /** Depois de excluir o milestone que se editava. */
  onRemoved?: () => void;
};

const REFUSAL_TEXTS: Partial<Record<MilestoneRefusal, string>> = {
  "title-required": "Dê um nome ao milestone.",
  "invalid-date": "A data não parece certa.",
  "milestone-not-found": "Este milestone não existe mais.",
};

export function useMilestoneFormSheet({ milestone, onClose, onRemoved }: MilestoneFormSheetProps) {
  const milestones = useMilestoneQueries();
  const [newMilestoneId] = useState(generateId);
  const [title, setTitle] = useState(milestone?.title ?? "");
  const [dueDate, setDueDate] = useState(milestone?.dueDate ?? "");
  const [errorText, setErrorText] = useState<string | null>(null);

  return {
    view: {
      sheetTitle: milestone === undefined ? "Novo milestone" : "Editar milestone",
      submitLabel: milestone === undefined ? "Criar milestone" : "Salvar",
      canRemove: milestone !== undefined,
      title,
      dueDate,
      today: milestones.today,
      errorText,
    },
    actions: {
      changeTitle: setTitle,
      changeDueDate: setDueDate,
      async submit(): Promise<void> {
        const request = { title, dueDate: dueDate === "" ? null : dueDate };
        const outcome =
          milestone === undefined
            ? await milestones.create({ id: newMilestoneId, ...request })
            : await milestones.edit(milestone.id, request);
        if (outcome.ok) onClose();
        else
          setErrorText(
            REFUSAL_TEXTS[outcome.reason as MilestoneRefusal] ??
              failureMapper.toText(outcome.reason),
          );
      },
      async remove(): Promise<void> {
        if (milestone === undefined) return;
        const outcome = await milestones.remove(milestone.id);
        if (!outcome.ok) {
          setErrorText(failureMapper.toText(outcome.reason));
          return;
        }
        onClose();
        onRemoved?.();
      },
    },
  };
}
