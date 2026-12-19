import { Button } from "@/app/components/atoms/button";
import { FormError } from "@/app/components/atoms/form-error";
import { Input } from "@/app/components/atoms/input";
import type { GoalCardView } from "./goal-card.mapper";
import { useGoalCard } from "./use-goal-card";

const SHORTCUT_AMOUNTS = [50, 100, 200] as const;

type GoalCardProps = {
  card: GoalCardView;
  isExpanded: boolean;
  onToggle: () => void;
};

/** Uma meta: título, prazo, progresso e, aberta, o aporte e a exclusão em dois passos. */
export function GoalCard({ card, isExpanded, onToggle }: GoalCardProps) {
  const { state, view, actions } = useGoalCard(card.id);

  return (
    <article className="card goal">
      <button className="goal-head" type="button" aria-expanded={isExpanded} onClick={onToggle}>
        <span className="grow">
          <span className="goal-title">{card.title}</span>
          <span className="tiny mt-1 block">{card.dueText}</span>
        </span>
        <span className="goal-percent">{card.percentText}</span>
      </button>

      <span className="bar block" data-tone={card.isCompleted ? "pos" : undefined}>
        <span style={{ width: `${Math.round(card.ratio * 100)}%` }} />
      </span>

      <div className="goal-lines">
        <div className="goal-line">
          <span>Guardado</span>
          <strong>{card.savedText}</strong>
        </div>
        {card.paceText === null ? null : (
          <div className="goal-line">
            <span>Ritmo necessário</span>
            <strong>{card.paceText}</strong>
          </div>
        )}
        {card.isCompleted ? (
          <div>
            <span className="chip" data-tone="pos">
              Concluída
            </span>
          </div>
        ) : null}
      </div>

      {isExpanded ? (
        <div className="stack">
          <label className="field-label" htmlFor={`contribution-${card.id}`}>
            Guardar agora (sai do saldo em conta)
          </label>
          <Input
            id={`contribution-${card.id}`}
            isMoney
            value={view.amountText}
            onChange={actions.changeAmount}
          />
          <div className="contribute">
            {SHORTCUT_AMOUNTS.map((shortcutAmount) => (
              <button
                key={shortcutAmount}
                type="button"
                onClick={() => actions.changeAmount(String(shortcutAmount))}
              >
                + R$ {shortcutAmount}
              </button>
            ))}
          </div>
          <FormError text={view.errorText} />
          <Button variant="primary" disabled={state.isWriting} onClick={actions.contribute}>
            Guardar
          </Button>
          {view.isConfirmingRemoval ? (
            <Button variant="danger" disabled={state.isWriting} onClick={actions.remove}>
              Confirmar exclusão
            </Button>
          ) : (
            <Button variant="ghost" onClick={actions.askRemoval}>
              Excluir meta
            </Button>
          )}
        </div>
      ) : null}
    </article>
  );
}
