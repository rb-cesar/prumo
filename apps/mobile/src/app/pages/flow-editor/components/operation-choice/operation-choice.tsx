import { Fragment } from "react";

type OperationChoiceProps<Operation extends string> = {
  question: string;
  operations: ReadonlyArray<
    readonly [operation: Operation, title: string, description: string, resource?: string]
  >;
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
      {operations.map(([operation, title, description, resource], index) => (
        <Fragment key={operation}>
          {resource === undefined || operations[index - 1]?.[3] === resource ? null : (
            <h3 className="field-label">{resource}</h3>
          )}
          <button className="palette-block" type="button" onClick={() => onPick(operation)}>
            <span>
              <strong className="block">{title}</strong>
              <span className="tiny">{description}</span>
            </span>
          </button>
        </Fragment>
      ))}
    </div>
  );
}
