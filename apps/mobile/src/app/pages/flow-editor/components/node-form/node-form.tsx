import { useState } from "react";
import type { FlowDiagram, FlowNodeOf } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { Segmented } from "@/app/components/molecules/segmented";
import { CodeEditor } from "../code-editor";
import { CodeText } from "../code-editor/code-text";
import { FieldList } from "./field-list";
import { useNodeRehearsal } from "./use-node-rehearsal";

type Tab = "inputs" | "code" | "outputs";

const TABS: Array<{ value: Tab; label: string }> = [
  { value: "inputs", label: "Entra" },
  { value: "code", label: "Código" },
  { value: "outputs", label: "Sai" },
];

type NodeFormProps = {
  node: FlowNodeOf<"node">;
  /** O fluxo com este Node como está na folha. */
  diagram: FlowDiagram;
  isIncomplete: boolean;
  /** Um Node novo abre no código. */
  isNew: boolean;
  onChange: (node: FlowNodeOf<"node">) => void;
};

/** A folha do Node: o que entra, o código e o que sai. */
export function NodeForm({ node, diagram, isIncomplete, isNew, onChange }: NodeFormProps) {
  const [tab, setTab] = useState<Tab>(isNew ? "code" : "inputs");
  const rehearsal = useNodeRehearsal(diagram, node.id, isIncomplete);
  const { name, inputs, body, outputs } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"node">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <>
      <Segmented kind="tabs" label="Parte do Node" value={tab} onChange={setTab} options={TABS} />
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
          <p className="tiny muted">Devolva null para o caminho parar aqui.</p>
        </>
      ) : null}
      {tab === "outputs" ? (
        <>
          <p className="small muted">O que este Node entrega.</p>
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
          <pre className="code-output" role="status" data-error={rehearsal?.error != null}>
            {rehearsal === null
              ? "Calculando…"
              : (rehearsal.error ?? (
                  <CodeText code={JSON.stringify(rehearsal.sampleOutput, null, 2)} />
                ))}
          </pre>
        </section>
      )}
    </>
  );
}
