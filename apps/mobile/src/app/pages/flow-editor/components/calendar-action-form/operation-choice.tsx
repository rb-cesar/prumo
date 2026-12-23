import type { CalendarOperation } from "trama-engine/editor";

const OPERATIONS: ReadonlyArray<readonly [CalendarOperation, string, string]> = [
  ["create", "Criar evento", "um evento novo"],
  ["change", "Mudar evento", "um evento que chegou pelo fluxo"],
];

/** O primeiro passo: criar ou mudar. */
export function OperationChoice({ onPick }: { onPick: (operation: CalendarOperation) => void }) {
  return (
    <div className="palette">
      <p className="small muted">O que fazer na agenda?</p>
      {OPERATIONS.map(([operation, title, description]) => (
        <button
          key={operation}
          className="palette-block"
          type="button"
          onClick={() => onPick(operation)}
        >
          <span>
            <strong className="block">{title}</strong>
            <span className="tiny">{description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
