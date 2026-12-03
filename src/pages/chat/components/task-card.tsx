import { useId, useState } from "react";
import type { TaskCardChange } from "../../../domain/chat/task-plan";
import type { MoneyDirection, TaskPriority } from "../../../domain/tasks/task";
import type { TaskScope } from "../../../domain/tasks/task-list";
import { Icon } from "../../../shared/components/icon";
import type { TaskCardView } from "../views/task-cards";

type TaskCardProps = {
  card: TaskCardView;
  /** Um cartão sozinho, ou com algo a resolver, já nasce com os campos abertos. */
  startsOpen: boolean;
  onToggle: (cardId: string) => void;
  onChange: (cardId: string, change: TaskCardChange) => void;
};

const PRIORITY_OPTIONS: Array<{ value: TaskPriority; label: string }> = [
  { value: "high", label: "Alta" },
  { value: "medium", label: "Média" },
  { value: "low", label: "Baixa" },
];

const DIRECTION_OPTIONS: Array<{ value: MoneyDirection; label: string }> = [
  { value: "expense", label: "A pagar" },
  { value: "income", label: "A receber" },
];

export function TaskCard({ card, startsOpen, onToggle, onChange }: TaskCardProps) {
  const [isAdjusting, setIsAdjusting] = useState(startsOpen || card.isBlocked);
  const fieldId = useId();
  const { fields } = card;
  const placementOptions: Array<{ value: TaskScope; label: string }> = [
    { value: "cycle", label: `Ciclo ${card.cycleLabel}` },
    { value: "backlog", label: "Backlog" },
  ];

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
          <div className="chat-card-kind">Tarefa</div>
          <div className="task-title">{card.title}</div>
          {card.sourceText === null ? null : (
            <div className="small muted">Você disse: “{card.sourceText}”</div>
          )}
          <div className="small muted">{card.detailText}</div>
        </div>
        {card.formattedAmount === null ? null : (
          <strong className="chat-card-amount">{card.formattedAmount}</strong>
        )}
      </div>

      {card.blockingText === null ? null : (
        <p className="chat-alert" data-tone="neg">
          {card.blockingText}
        </p>
      )}
      {card.backlogNoteText === null ? null : <p className="small muted">{card.backlogNoteText}</p>}

      {isAdjusting ? (
        <div className="stack">
          <div className="field">
            <label className="field-label" htmlFor={`${fieldId}-title`}>
              O que precisa ser feito?
            </label>
            <input
              className="input"
              id={`${fieldId}-title`}
              type="text"
              autoComplete="off"
              value={fields.title}
              onChange={(event) => onChange(card.id, { title: event.target.value })}
            />
          </div>
          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor={`${fieldId}-due`}>
                Prazo
              </label>
              <input
                className="input"
                id={`${fieldId}-due`}
                type="date"
                value={fields.dueDate}
                onChange={(event) => onChange(card.id, { dueDate: event.target.value })}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor={`${fieldId}-priority`}>
                Prioridade
              </label>
              <select
                className="select"
                id={`${fieldId}-priority`}
                value={fields.priority}
                onChange={(event) =>
                  onChange(card.id, { priority: event.target.value as TaskPriority })
                }
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${fieldId}-time`}>
              Horário (opcional)
            </label>
            <input
              className="input"
              id={`${fieldId}-time`}
              type="time"
              disabled={fields.dueDate === ""}
              value={fields.dueTime}
              onChange={(event) => onChange(card.id, { dueTime: event.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${fieldId}-amount`}>
              Valor, se tiver (opcional)
            </label>
            <input
              className="input numeric"
              id={`${fieldId}-amount`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={fields.amountText}
              onChange={(event) => onChange(card.id, { amountText: event.target.value })}
            />
          </div>
          {fields.amountText.trim() === "" ? null : (
            <fieldset className="field">
              <legend className="field-label">Esse valor é</legend>
              <div className="chip-row">
                {DIRECTION_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    className="filter-chip chat-envelope"
                    type="button"
                    aria-pressed={fields.direction === option.value}
                    onClick={() => onChange(card.id, { direction: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset className="field">
            <legend className="field-label">Situação</legend>
            <div className="chip-row">
              <button
                className="filter-chip chat-envelope"
                type="button"
                aria-pressed={fields.isDone}
                onClick={() => onChange(card.id, { isDone: !fields.isDone })}
              >
                Já feita
              </button>
            </div>
          </fieldset>
          {fields.isDone ? null : (
            <fieldset className="field">
              <legend className="field-label">Entra em</legend>
              <div className="chip-row">
                {placementOptions.map((option) => (
                  <button
                    key={option.value}
                    className="filter-chip chat-envelope"
                    type="button"
                    aria-pressed={fields.placement === option.value}
                    onClick={() => onChange(card.id, { placement: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      ) : null}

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
