import type { RecordedStep } from "@prumo/shared/schemas/flow.schema";
import type { FlowData, FlowDiagram, FlowNode, RehearsalStep } from "trama-engine/editor";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { BLOCK_DISPLAYS, PLUGINS } from "@/app/shared/flow-block-displays";
import { requestText } from "@/app/shared/flow-step-texts";
import { localToday } from "@/helpers/local-today";

const dataText = (data: FlowData) =>
  Object.entries(data)
    .map(([name, value]) => `${name}: ${JSON.stringify(value)}`)
    .join(", ");

function roleOf({ type }: FlowNode) {
  const plugin = PLUGINS.find((candidate) => candidate.type === type);
  return { isTrigger: plugin?.family === "input", isAction: plugin?.family === "output" };
}

const titleOf = (node: FlowNode) =>
  node.type === "node" ? node.settings.name : BLOCK_DISPLAYS[node.type].title;

/** O que a Action faria com o que chegou, sem fazer. */
const intentOf = (node: FlowNode, input: FlowData) =>
  requestText({ node, step: { input } } as RecordedStep, localToday());

function Line({ label, text }: { label: string; text: string }) {
  return (
    <p className="small">
      <strong>{label}</strong> <span className="muted">{text}</span>
    </p>
  );
}

function Step({ node, step }: { node: FlowNode; step: RehearsalStep }) {
  const { isTrigger, isAction } = roleOf(node);
  return (
    <section className="test-step" aria-label={titleOf(node)}>
      <h3 className="field-label">{titleOf(node)}</h3>
      {isTrigger ? null : <Line label="Entrou" text={dataText(step.input)} />}
      {step.error !== null ? (
        <p className="flow-problem">{step.error}</p>
      ) : isAction ? (
        <Line label="Faria" text={intentOf(node, step.input)} />
      ) : node.type === "condition" ? (
        <Line label="Seguiu por" text={step.port === "yes" ? "Sim" : "Não"} />
      ) : step.output === null ? (
        <Line label="Parou" text="o código devolveu null" />
      ) : (
        <Line label="Saiu" text={dataText(step.output)} />
      )}
    </section>
  );
}

type TestSheetProps = {
  diagram: FlowDiagram;
  steps: readonly RehearsalStep[];
  onRepeat: () => void;
  onClose: () => void;
};

/** O teste do fluxo inteiro: o que entrou e saiu de cada passo, até onde o fluxo chega. */
export function TestSheet({ diagram, steps, onRepeat, onClose }: TestSheetProps) {
  return (
    <BottomSheet title="Teste do fluxo" onClose={onClose}>
      {steps.map((step) => {
        const node = diagram.nodes.find((candidate) => candidate.id === step.nodeId);
        return node === undefined ? null : <Step key={step.nodeId} node={node} step={step} />;
      })}
      <p className="small muted">Nada foi criado nem mudado: é só um teste.</p>
      <button className="btn btn-primary btn-block" type="button" onClick={onRepeat}>
        Testar de novo
      </button>
    </BottomSheet>
  );
}
