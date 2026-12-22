import { BottomSheet } from "@/app/components/molecules/bottom-sheet";
import type { ReviewSummaryView } from "@/app/pages/today/today-page.mapper";
import { type ReviewForm, useReviewSheet } from "./use-review-sheet";

type ReviewSheetProps = {
  /** O ciclo e o resumo dele, em cima das perguntas (BR-H06). */
  summary: ReviewSummaryView;
  onClose: () => void;
};

const QUESTIONS: Array<{ field: keyof ReviewForm; label: string; placeholder: string }> = [
  { field: "worked", label: "O que funcionou?", placeholder: "Ex.: Planejei na segunda" },
  {
    field: "hindered",
    label: "O que atrapalhou?",
    placeholder: "Ex.: Gastei demais no fim de semana",
  },
  {
    field: "changeNext",
    label: "O que muda no próximo ciclo?",
    placeholder: "Ex.: Planejar no máximo 7 tarefas",
  },
];

export function ReviewSheet({ summary, onClose }: ReviewSheetProps) {
  const { state, view, actions } = useReviewSheet({ onClose });

  return (
    <BottomSheet onClose={onClose}>
      <BottomSheet.Title>{`Revisão do ciclo ${summary.cycleLabel}`}</BottomSheet.Title>
      <div className="preview-box">
        <div className="goal-line">
          <span>Tarefas concluídas</span>
          <strong>{summary.doneText}</strong>
        </div>
        <div className="goal-line">
          <span>Gasto do dia a dia</span>
          <strong>{summary.spendingText}</strong>
        </div>
        <div className="goal-line">
          <span>Guardado no mês</span>
          <strong>{summary.savedText}</strong>
        </div>
      </div>
      {QUESTIONS.map((question) => (
        <div key={question.field} className="field">
          <label className="field-label" htmlFor={`review-${question.field}`}>
            {question.label}
          </label>
          <textarea
            className="textarea"
            id={`review-${question.field}`}
            placeholder={question.placeholder}
            value={view.form[question.field]}
            onChange={(event) => actions.change(question.field, event.target.value)}
          />
        </div>
      ))}
      {view.errorText === null ? null : (
        <p className="form-error" role="alert">
          {view.errorText}
        </p>
      )}
      <button
        className="btn btn-primary btn-block"
        type="button"
        disabled={state.isWriting}
        onClick={actions.submit}
      >
        Salvar revisão
      </button>
      <button className="btn btn-secondary btn-block" type="button" onClick={onClose}>
        Agora não
      </button>
    </BottomSheet>
  );
}
