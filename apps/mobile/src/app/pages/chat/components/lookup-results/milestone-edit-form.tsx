import type { MilestoneSummary } from "@prumo/shared/schemas/milestone.schema";
import { Field } from "@/app/components/molecules/field";
import { useMilestoneFormSheet } from "@/app/components/organisms/milestone-form-sheet/use-milestone-form-sheet";

type MilestoneEditFormProps = {
  milestone: MilestoneSummary;
  onSaved: () => void;
  onCancel: () => void;
};

export function MilestoneEditForm({ milestone, onSaved, onCancel }: MilestoneEditFormProps) {
  const { view, actions } = useMilestoneFormSheet({ milestone, onClose: onSaved });

  return (
    <div className="stack">
      <Field label="Nome">
        <Field.Input type="text" value={view.title} onChange={actions.changeTitle} />
      </Field>
      <Field label="Prazo (opcional)">
        <Field.Input type="date" value={view.dueDate} onChange={actions.changeDueDate} />
      </Field>
      {view.errorText === null ? null : (
        <p className="chat-alert" data-tone="neg" role="alert">
          {view.errorText}
        </p>
      )}
      <div className="chat-card-actions">
        <button className="btn btn-secondary" type="button" onClick={onCancel}>
          Cancelar
        </button>
        <button className="btn btn-primary" type="button" onClick={() => void actions.submit()}>
          Salvar
        </button>
      </div>
    </div>
  );
}
