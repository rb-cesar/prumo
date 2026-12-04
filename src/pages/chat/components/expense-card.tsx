import { useId, useState } from "react";
import type { ExpenseCardChange } from "../../../schemas/expense-plan.schema";
import { Icon } from "../../_shared/components/icon";
import type { ExpenseCardView } from "../views/expense-cards";

type ExpenseCardProps = {
  card: ExpenseCardView;
  envelopeOptions: Array<{ id: string; name: string }>;
  /** Um cartão sozinho, ou com algo a resolver, já nasce com os campos abertos. */
  startsOpen: boolean;
  onToggle: (cardId: string) => void;
  onChange: (cardId: string, change: ExpenseCardChange) => void;
};

export function ExpenseCard({
  card,
  envelopeOptions,
  startsOpen,
  onToggle,
  onChange,
}: ExpenseCardProps) {
  const [isAdjusting, setIsAdjusting] = useState(startsOpen || card.isBlocked);
  const fieldId = useId();

  return (
    <li className="chat-card" data-marked={card.isMarked} data-blocked={card.isBlocked}>
      <div className="chat-card-head">
        <label className="chat-mark">
          <input
            className="sr-only"
            type="checkbox"
            aria-label={card.title}
            checked={card.isMarked}
            disabled={card.isBlocked}
            onChange={() => onToggle(card.id)}
          />
          <span className="chat-mark-box" aria-hidden="true">
            {card.isBlocked ? <Icon name="lock" size={18} /> : null}
            {card.isMarked ? <Icon name="check" size={16} /> : null}
          </span>
        </label>
        <div className="grow">
          <div className="chat-card-kind">Gasto</div>
          <div className="task-title">{card.title}</div>
          <div className="small muted">{card.detailText}</div>
        </div>
        <strong className="chat-card-amount">{card.formattedAmount}</strong>
      </div>

      {card.blockingText === null ? null : (
        <p className="chat-alert" data-tone="neg">
          {card.blockingText}
        </p>
      )}
      {card.wasUnmarkedByNewAlert ? (
        <p className="chat-alert" data-tone="near">
          <strong>Desmarquei:</strong> apareceu um aviso novo.
        </p>
      ) : null}
      {card.attentionTexts.map((text) => (
        <p key={text} className="chat-alert" data-tone="near">
          <strong>Atenção:</strong> {text}
        </p>
      ))}

      {isAdjusting ? (
        <div className="stack">
          <div className="field">
            <label className="field-label" htmlFor={`${fieldId}-amount`}>
              Valor
            </label>
            <input
              className="input numeric"
              id={`${fieldId}-amount`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={card.amountText}
              onChange={(event) => onChange(card.id, { amountText: event.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${fieldId}-description`}>
              Descrição
            </label>
            <input
              className="input"
              id={`${fieldId}-description`}
              type="text"
              autoComplete="off"
              value={card.description}
              onChange={(event) => onChange(card.id, { description: event.target.value })}
            />
          </div>
          <fieldset className="field">
            <legend className="field-label">Envelope</legend>
            <div className="chip-row">
              {envelopeOptions.map((envelope) => (
                <button
                  key={envelope.id}
                  className="filter-chip chat-envelope"
                  type="button"
                  aria-pressed={card.envelopeId === envelope.id}
                  onClick={() => onChange(card.id, { envelopeId: envelope.id })}
                >
                  {envelope.name}
                  {card.suggestedEnvelopeId === envelope.id ? " · sugestão" : ""}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      ) : null}

      {card.afterSavingText === null ? null : <p className="small muted">{card.afterSavingText}</p>}
      <button
        className="link chat-adjust"
        type="button"
        aria-expanded={isAdjusting}
        onClick={() => setIsAdjusting(!isAdjusting)}
      >
        {isAdjusting ? "Recolher" : "Ajustar"}
      </button>
    </li>
  );
}
