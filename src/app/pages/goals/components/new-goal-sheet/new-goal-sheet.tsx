import { BottomSheet } from "@/app/components/bottom-sheet";
import { useNewGoalSheet } from "./use-new-goal-sheet";

export function NewGoalSheet({ onClose }: { onClose: () => void }) {
  const { view, actions } = useNewGoalSheet({ onClose });
  const { form } = view;

  return (
    <BottomSheet title="Nova meta" onClose={onClose}>
      <div className="field">
        <label className="field-label" htmlFor="new-goal-title">
          Nome da meta
        </label>
        <input
          className="input"
          id="new-goal-title"
          type="text"
          autoComplete="off"
          placeholder="Ex.: Viagem de julho"
          value={form.title}
          onChange={(event) => actions.change("title", event.target.value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="new-goal-target">
          Quanto quero juntar
        </label>
        <input
          className="input numeric"
          id="new-goal-target"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={form.targetText}
          onChange={(event) => actions.change("targetText", event.target.value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="new-goal-initial">
          Quanto já tenho guardado (opcional)
        </label>
        <input
          className="input numeric"
          id="new-goal-initial"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={form.initialSavedText}
          onChange={(event) => actions.change("initialSavedText", event.target.value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="new-goal-due-date">
          Prazo
        </label>
        <input
          className="input"
          id="new-goal-due-date"
          type="date"
          value={form.dueDate}
          onChange={(event) => actions.change("dueDate", event.target.value)}
        />
      </div>
      {view.errorText === null ? null : (
        <p className="form-error" role="alert">
          {view.errorText}
        </p>
      )}
      <button className="btn btn-primary btn-block" type="button" onClick={actions.submit}>
        Salvar
      </button>
      <button className="btn btn-secondary btn-block" type="button" onClick={onClose}>
        Cancelar
      </button>
    </BottomSheet>
  );
}
