import type { TaskCompletion } from "@prumo/shared/schemas/task.schema";
import { useState } from "react";
import { completeTaskSheetMapper } from "./complete-task-sheet.mapper";

export function useCompleteTaskSheet(completion: TaskCompletion) {
  const [chosenEnvelopeId, setChosenEnvelopeId] = useState<string | null>(
    completion.envelopeIdFromTask === null ? (completion.envelopes[0]?.id ?? null) : null,
  );

  return {
    view: {
      ...completeTaskSheetMapper.toView(completion, chosenEnvelopeId),
      chosenEnvelopeId,
    },
    actions: { chooseEnvelope: setChosenEnvelopeId },
  };
}
