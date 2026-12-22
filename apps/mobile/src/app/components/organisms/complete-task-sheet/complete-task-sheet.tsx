import type { TaskCompletion } from "@prumo/shared/schemas/task.schema";
import { FormError } from "@/app/components/atoms/form-error";
import { BottomSheet } from "@/app/components/molecules/bottom-sheet";
import { useCompleteTaskSheet } from "./use-complete-task-sheet";
import type { CompletionChoice } from "./use-task-actions";

type CompleteTaskSheetProps = {
  completion: TaskCompletion;
  errorText: string | null;
  isWriting: boolean;
  onChoose: (choice: CompletionChoice) => void;
  onCancel: () => void;
};

const BAR_TONE_BY_STATUS = { ok: undefined, "near-limit": "near", "over-budget": "over" } as const;

/** "Concluir e lançar no financeiro?": a tarefa tem valor, então a pessoa decide se ele vira lançamento. */
export function CompleteTaskSheet({
  completion,
  errorText,
  isWriting,
  onChoose,
  onCancel,
}: CompleteTaskSheetProps) {
  const { view, actions } = useCompleteTaskSheet(completion);
  const { preview } = view;

  return (
    <BottomSheet onClose={onCancel}>
      <BottomSheet.Title>Concluir e lançar no financeiro?</BottomSheet.Title>
      <p className="muted">
        “{view.title}” tem valor. {view.questionText}
      </p>

      {view.needsEnvelopeChoice ? (
        <div className="field">
          <label className="field-label" htmlFor="complete-task-envelope">
            Envelope
          </label>
          <select
            className="select"
            id="complete-task-envelope"
            value={view.chosenEnvelopeId ?? ""}
            onChange={(event) => actions.chooseEnvelope(event.target.value)}
          >
            {view.envelopeOptions.map((envelope) => (
              <option key={envelope.id} value={envelope.id}>
                {envelope.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {preview?.kind === "income" ? (
        <div className="preview-box">
          <div className="goal-line">
            <span>Saldo em conta agora</span>
            <strong>{preview.balanceNowText}</strong>
          </div>
          <div className="goal-line">
            <span>Depois de lançar</span>
            <strong className="text-pos-ink">{preview.balanceAfterText}</strong>
          </div>
        </div>
      ) : null}

      {preview?.kind === "expense" ? (
        <div className="preview-box">
          <div className="goal-line">
            <span>{preview.envelopeName} depois de lançar</span>
            <strong>{preview.afterText}</strong>
          </div>
          <span className="bar block" data-tone={BAR_TONE_BY_STATUS[preview.status]}>
            <span style={{ width: `${Math.round(preview.fillRatio * 100)}%` }} />
          </span>
        </div>
      ) : null}

      <FormError text={errorText} />
      <button
        className="btn btn-primary btn-block"
        type="button"
        disabled={!view.canPost || isWriting}
        onClick={() => onChoose({ kind: "post", envelopeId: view.chosenEnvelopeId })}
      >
        Lançar e concluir
      </button>
      <button
        className="btn btn-secondary btn-block"
        type="button"
        disabled={isWriting}
        onClick={() => onChoose({ kind: "only-complete" })}
      >
        Só concluir
      </button>
    </BottomSheet>
  );
}
