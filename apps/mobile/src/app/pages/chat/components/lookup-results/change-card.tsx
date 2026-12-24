import type { ChatChanges } from "@prumo/shared/schemas/chat.schema";
import type { FoundView } from "./found.mapper";
import { FoundCard } from "./found-card";
import { useChangeCard } from "./use-change-card";

type ChangeCardProps = {
  found: FoundView;
  changes: ChatChanges;
  /** Abre a edição à mão. */
  onEdit: () => void;
  onCancel: () => void;
};

/** O antes e o depois, com o botão de confirmar. */
export function ChangeCard({ found, changes, onEdit, onCancel }: ChangeCardProps) {
  const { view, actions } = useChangeCard(found, changes);

  return (
    <FoundCard found={found}>
      {view.wasApplied ? (
        <p className="small muted" role="status">
          Salvo.
        </p>
      ) : (
        <>
          {view.lines.map((line) => (
            <p key={line.label} className="small">
              <span className="muted">{line.label}:</span> {line.before} →{" "}
              <strong>{line.after}</strong>
            </p>
          ))}
          {view.problem === null ? null : (
            <p className="chat-alert" data-tone="near">
              {view.problem}
            </p>
          )}
          {view.lines.length === 0 && view.problem === null ? (
            <p className="small muted">Já está assim.</p>
          ) : null}
          {view.errorText === null ? null : (
            <p className="chat-alert" data-tone="neg" role="alert">
              {view.errorText}
            </p>
          )}
          <div className="chat-card-actions">
            <button className="btn btn-secondary" type="button" onClick={onCancel}>
              Cancelar
            </button>
            <button className="btn btn-secondary" type="button" onClick={onEdit}>
              Editar à mão
            </button>
            {view.lines.length === 0 ? null : (
              <button
                className="btn btn-primary"
                type="button"
                disabled={view.isSaving}
                onClick={() => void actions.apply()}
              >
                Confirmar
              </button>
            )}
          </div>
        </>
      )}
    </FoundCard>
  );
}
