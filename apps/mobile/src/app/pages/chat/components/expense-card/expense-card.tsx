import type { ExpenseCardChange } from "@prumo/shared/schemas/chat.schema";
import { useId } from "react";
import { PlanCard } from "@/app/pages/chat/components/plan-card";
import type { ExpenseCardView } from "./expense-card.mapper";

type ExpenseCardProps = {
  card: ExpenseCardView;
  envelopeOptions: Array<{ id: string; name: string }>;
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
  const fieldId = useId();

  return (
    <PlanCard isMarked={card.isMarked} isBlocked={card.isBlocked} startsOpen={startsOpen}>
      <PlanCard.Head
        kind="Gasto"
        title={card.title}
        amount={card.formattedAmount}
        onToggle={() => onToggle(card.id)}
      >
        <div className="small muted">{card.detailText}</div>
      </PlanCard.Head>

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

      <PlanCard.Fields>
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
      </PlanCard.Fields>

      {card.afterSavingText === null ? null : <p className="small muted">{card.afterSavingText}</p>}
      <PlanCard.Adjust />
    </PlanCard>
  );
}
