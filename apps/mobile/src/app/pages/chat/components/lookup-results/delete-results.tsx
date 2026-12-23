import { Icon } from "@/app/components/atoms/icon";
import type { FoundView } from "./found.mapper";
import { FoundCard } from "./found-card";
import { NothingFound } from "./nothing-found";
import { useDeleteResults } from "./use-delete-results";

export function DeleteResults({ items }: { items: FoundView[] }) {
  const { view, actions } = useDeleteResults(items);

  return (
    <>
      {view.removed.length === 0 ? null : (
        <p className="small muted" role="status">
          Excluído: {view.removed.join(", ")}
        </p>
      )}
      {items.length === 0 && view.removed.length === 0 ? <NothingFound /> : null}
      {items.length === 0 ? null : (
        <>
          <h2 className="chat-plan-title">Marque o que excluir</h2>
          <ul className="stack">
            {items.map((found) => {
              const isMarked = view.markedIds.includes(found.id);
              return (
                <FoundCard
                  key={found.id}
                  found={found}
                  mark={
                    <label className="chat-mark">
                      <input
                        className="sr-only"
                        type="checkbox"
                        aria-label={found.title}
                        checked={isMarked}
                        onChange={() => actions.toggle(found.id)}
                      />
                      <span className="chat-mark-box" aria-hidden="true">
                        {isMarked ? <Icon name="check" size={16} /> : null}
                      </span>
                    </label>
                  }
                />
              );
            })}
          </ul>
          <p className="chat-alert" data-tone="neg">
            Excluir não tem como desfazer. As tarefas de um milestone excluído continuam.
          </p>
          <div className="chat-card-actions">
            <button className="btn btn-secondary" type="button" onClick={actions.clear}>
              Cancelar
            </button>
            <button
              className="btn btn-danger"
              type="button"
              disabled={view.markedCount === 0 || view.isRemoving}
              onClick={() => void actions.remove()}
            >
              Excluir {view.markedCount === 0 ? "" : view.markedCount}
            </button>
          </div>
        </>
      )}
      {view.errorText === null ? null : (
        <p className="chat-alert" data-tone="neg" role="alert">
          {view.errorText}
        </p>
      )}
    </>
  );
}
