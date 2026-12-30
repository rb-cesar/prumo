import type { RecordedRun } from "@prumo/shared/schemas/flow.schema";
import type { FlowData, FlowDiagram, FlowField, FlowNode } from "trama-engine/editor";
import { BLOCK_DISPLAYS } from "@/app/shared/flow-block-displays";
import { localTimeOf } from "@/helpers/local-moment";

/** De quantos itens de uma lista se mostra o conteúdo. */
const SHOWN_ITEMS = 3;

const titleOf = (node: FlowNode) =>
  node.type === "node" ? node.settings.name || "Node" : BLOCK_DISPLAYS[node.type].title;

/** Os Nodes ligados na entrada deste, pelo nome que aparece no cartão. */
function sourcesOf(diagram: FlowDiagram, nodeId: string): string {
  const ids = diagram.edges.filter((edge) => edge.to === nodeId).map((edge) => edge.from);
  return diagram.nodes
    .filter((node) => ids.includes(node.id))
    .map(titleOf)
    .join(" e ");
}

function valueText(value: unknown): string {
  if (value === null || value === "") return "vazio";
  return typeof value === "string" ? value : JSON.stringify(value);
}

function itemText(item: unknown): string {
  if (typeof item !== "object" || item === null || Array.isArray(item)) return valueText(item);
  return Object.entries(item)
    .map(([name, value]) => `${name}: ${valueText(value)}`)
    .join(", ");
}

function Fields({ data }: { data: FlowData }) {
  const entries = Object.entries(data);
  if (entries.length === 0) return <p className="small muted">Nada.</p>;
  return (
    <ul className="node-inputs">
      {entries.map(([name, value]) => (
        <li key={name}>
          <strong>{name}</strong>
          {Array.isArray(value) ? (
            <span className="small">
              {value.length === 1 ? "1 item" : `${value.length} itens`}
              {value.slice(0, SHOWN_ITEMS).map((item, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a lista é só para ler
                <span className="tiny muted block" key={index}>
                  {itemText(item)}
                </span>
              ))}
            </span>
          ) : (
            <span className="small">{valueText(value)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** De onde vêm os campos que dá para usar aqui. */
export function ArrivingSummary(props: {
  diagram: FlowDiagram;
  nodeId: string;
  incoming: readonly FlowField[];
}) {
  const source = sourcesOf(props.diagram, props.nodeId);
  if (source === "" || props.incoming.length === 0) return null;
  return (
    <p className="small muted">
      Chega de {source}: {props.incoming.map((field) => field.name).join(", ")}.
    </p>
  );
}

/** O que entrou e saiu deste Node na última vez que ele rodou, com os dados de verdade. */
export function LastRun({ runs, nodeId }: { runs: readonly RecordedRun[]; nodeId: string }) {
  const run = runs.find(({ steps }) => steps.some(({ step }) => step.nodeId === nodeId));
  const recorded = run?.steps.find(({ step }) => step.nodeId === nodeId);
  if (run === undefined || recorded === undefined) return null;
  const { step, node } = recorded;
  const isTrigger = run.run.diagram.edges.every((edge) => edge.to !== node.id);
  return (
    <details className="run-data">
      <summary className="field-label">
        Última vez que rodou, às {localTimeOf(run.run.startedAt)}
      </summary>
      {isTrigger ? null : (
        <>
          <h3 className="field-label">Entrou, de {sourcesOf(run.run.diagram, node.id)}</h3>
          <Fields data={step.input} />
        </>
      )}
      <h3 className="field-label">Saiu</h3>
      {step.status === "needs-approval" ? (
        <p className="small">Esperando seu ok, em Execuções.</p>
      ) : step.status === "failed" ? (
        <p className="flow-problem">{step.failureDetail ?? "Este passo falhou."}</p>
      ) : step.output === null ? (
        <p className="small muted">Nada: o caminho não seguiu.</p>
      ) : (
        <Fields data={step.output} />
      )}
    </details>
  );
}
