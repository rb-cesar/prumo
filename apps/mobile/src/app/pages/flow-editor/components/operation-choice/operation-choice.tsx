type OperationChoiceProps<Operation extends string> = {
  question: string;
  operations: ReadonlyArray<readonly [Operation, string, string]>;
  onPick: (operation: Operation) => void;
};

/** O primeiro passo de uma Action: o que fazer. */
export function OperationChoice<Operation extends string>({
  question,
  operations,
  onPick,
}: OperationChoiceProps<Operation>) {
  return (
    <div className="palette">
      <p className="small muted">{question}</p>
      {operations.map(([operation, title, description]) => (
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
