import { useState } from "react";
import {
  type FlowDiagram,
  type FlowNodeOf,
  newInputFieldsOf,
  withIncomingFields,
} from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { Segmented } from "@/app/components/molecules/segmented";
import { flowFailureText } from "@/app/shared/flow-texts";
import { CodeEditor } from "../code-editor";
import { CodeText } from "../code-editor/code-text";
import { FieldList } from "./field-list";
import { useFollowReturn } from "./use-follow-return";
import { type NodeRehearsal, useNodeRehearsal } from "./use-node-rehearsal";

type Tab = "inputs" | "code" | "outputs";

const TABS: Array<{ value: Tab; label: string }> = [
  { value: "inputs", label: "Entra" },
  { value: "code", label: "Código" },
  { value: "outputs", label: "Sai" },
];

function errorTextOf(rehearsal: NodeRehearsal, isIncomplete: boolean): string | null {
  if (isIncomplete) return "Corrija os nomes dos campos para testar o código.";
  if (rehearsal.status === "failed") {
    return `Não consegui testar o código. ${flowFailureText(rehearsal.reason)}`;
  }
  return rehearsal.status === "done" ? rehearsal.error : null;
}

type NodeFormProps = {
  node: FlowNodeOf<"node">;
  /** O fluxo com este Node como está na folha. */
  diagram: FlowDiagram;
  isIncomplete: boolean;
  /** Um Node novo abre no código. */
  isNew: boolean;
  onChange: (node: FlowNodeOf<"node">) => void;
  onPendingChange: (isPending: boolean) => void;
};

/** A folha do Node: o que entra, o código e o que sai. */
export function NodeForm(props: NodeFormProps) {
  const { node, diagram, isIncomplete, isNew, onChange, onPendingChange } = props;
  const [tab, setTab] = useState<Tab>(isNew ? "code" : "inputs");
  const rehearsal = useNodeRehearsal(diagram, node.id, isIncomplete);
  useFollowReturn({ node, rehearsal, onChange, onPendingChange });
  const errorText = errorTextOf(rehearsal, isIncomplete);
  const arrived = newInputFieldsOf(diagram, node.id).map((field) => field.name);
  const { name, inputs, body, outputs } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"node">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <>
      <Segmented kind="tabs" label="Parte do Node" value={tab} onChange={setTab} options={TABS} />
      {arrived.length === 0 ? null : (
        <div className="node-arrived">
          <p className="small">Do Node anterior chega também: {arrived.join(", ")}.</p>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => onChange({ ...node, settings: withIncomingFields(diagram, node) })}
          >
            Adicionar à entrada
          </button>
        </div>
      )}
      {tab === "inputs" ? (
        <>
          <Field label="Nome do Node">
            <Field.Input value={name} onChange={(value) => change({ name: value })} />
          </Field>
          <p className="small muted">O que este Node recebe, com um exemplo.</p>
          <FieldList
            fields={inputs}
            hasExample
            onChange={(fields) => change({ inputs: fields as typeof inputs })}
          />
        </>
      ) : null}
      {tab === "code" ? (
        <>
          <CodeEditor
            body={body}
            argumentNames={inputs.map((field) => field.name)}
            sampleInput={Object.fromEntries(inputs.map((field) => [field.name, field.example]))}
            onChange={(value) => change({ body: value })}
          />
          <p className="tiny muted">
            O return é sempre um objeto, como return {"{ titulo }"}. Devolva null para o caminho
            parar aqui.
          </p>
        </>
      ) : null}
      {tab === "outputs" ? (
        <>
          <p className="small muted">O que este Node entrega. Os campos vêm do return.</p>
          <FieldList
            fields={outputs}
            hasExample={false}
            onChange={(fields) => change({ outputs: fields })}
          />
        </>
      ) : null}
      {tab === "inputs" ? null : (
        <section>
          <h3 className="field-label">
            Sai <span className="tiny">com os dados de exemplo</span>
          </h3>
          <pre className="code-output" role="status" data-error={errorText !== null}>
            {errorText ??
              (rehearsal.status === "done" ? (
                <CodeText code={JSON.stringify(rehearsal.sampleOutput, null, 2)} />
              ) : (
                "Calculando…"
              ))}
          </pre>
        </section>
      )}
    </>
  );
}
