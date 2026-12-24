import {
  arrivingFields,
  type FlowDiagram,
  type FlowNodeOf,
  hasNewReading,
  type NodeInputField,
  readInputsOf,
} from "trama-engine/editor";
import { KIND_LABELS } from "./field-list";

const kindName = Object.fromEntries(KIND_LABELS);

/** O exemplo de um campo; de uma lista, só o tamanho. */
function exampleText(example: NodeInputField["example"]): string {
  if (example === null || example === "") return "vazio";
  if (!Array.isArray(example)) return String(example);
  return example.length === 1 ? "1 item" : `${example.length} itens`;
}

type NodeInputProps = {
  node: FlowNodeOf<"node">;
  diagram: FlowDiagram;
  onRead: (inputs: NodeInputField[]) => void;
};

/** O que o Node leu do que vem antes. Só muda quando a pessoa pede para reler. */
export function NodeInput({ node, diagram, onRead }: NodeInputProps) {
  const { inputs } = node.settings;
  const arriving = new Set(arrivingFields(diagram, node.id).map((field) => field.name));
  const isStale = arriving.size > 0 && hasNewReading(diagram, node);

  return (
    <div className="stack">
      {inputs.length === 0 ? (
        <p className="small muted">
          {arriving.size === 0
            ? "Nada chega ainda. Ligue um Trigger ou um Node antes deste."
            : "Este Node ainda não leu o que chega."}
        </p>
      ) : (
        <ul className="node-inputs" aria-label="Entrada do Node">
          {inputs.map(({ name, kind, example }) => (
            <li key={name}>
              <strong>{name}</strong>
              <span className="tiny muted">{kindName[kind]}</span>
              <span className="small">{exampleText(example)}</span>
              {arriving.has(name) ? null : (
                <span className="small node-input-missing">Não chega do Node anterior.</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {isStale ? (
        <p className="small" role="status">
          O que chega mudou desde a última leitura.
        </p>
      ) : null}
      <button
        className="btn btn-secondary btn-block"
        type="button"
        disabled={arriving.size === 0}
        onClick={() => onRead(readInputsOf(diagram, node.id))}
      >
        Reler entrada
      </button>
    </div>
  );
}
