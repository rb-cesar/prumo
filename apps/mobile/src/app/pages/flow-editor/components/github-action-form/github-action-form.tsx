import type {
  FlowField,
  FlowNodeOf,
  GitHubActionSettings,
  GitHubOperation,
} from "trama-engine/editor";
import { repositoryName } from "@/app/shared/github-phrases";
import { OperationChoice } from "../operation-choice";
import { PluginForm } from "../plugin-form";
import { RepositorySelect } from "../repository-select";

const OPERATIONS: ReadonlyArray<readonly [GitHubOperation, string, string]> = [
  ["create", "Criar issue", "uma issue nova"],
  ["comment", "Comentar em uma issue", "a que chegou pelo fluxo"],
  ["close", "Fechar issue", "a que chegou pelo fluxo"],
];

type GitHubActionFormProps = {
  node: FlowNodeOf<"github-action">;
  incoming: readonly FlowField[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"github-action">) => void;
};

/** A Action do GitHub: primeiro o que fazer, depois o repositório e cada campo. */
export function GitHubActionForm({ node, incoming, isNew, onChange }: GitHubActionFormProps) {
  const { operation, repository, title, text, issue } = node.settings;
  const change = (settings: Partial<GitHubActionSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  if (operation === null) {
    /** O número e o título que chegam já vêm ligados. */
    const arrives = (name: string, kind: FlowField["kind"]) =>
      incoming.some((field) => field.name === name && field.kind === kind);
    return (
      <OperationChoice
        question="O que fazer no repositório?"
        operations={OPERATIONS}
        onPick={(choice) =>
          change({
            operation: choice,
            title:
              choice === "create" && arrives("titulo", "text")
                ? { from: "field", name: "titulo" }
                : null,
            issue:
              choice !== "create" && arrives("numero", "number")
                ? { from: "field", name: "numero" }
                : null,
          })
        }
      />
    );
  }

  const where = repository === null ? " em …" : ` em ${repositoryName(repository)}.`;
  const number = <PluginForm.PreviewValue value={issue} format={(value) => `#${value}`} />;
  return (
    <PluginForm plugin="github" incoming={incoming} showsMissing={!isNew}>
      <PluginForm.Operation
        title={OPERATIONS.find(([value]) => value === operation)?.[1] ?? ""}
        onSwap={() => change({ operation: null, text: null })}
      />
      <RepositorySelect value={repository} onChange={(value) => change({ repository: value })} />
      {operation === "create" ? (
        <>
          <PluginForm.Text
            label="Título"
            value={title}
            isRequired
            onChange={(value) => change({ title: value })}
          />
          <PluginForm.More isFilled={text !== null}>
            <PluginForm.Text
              label="Texto"
              value={text}
              onChange={(value) => change({ text: value })}
            />
          </PluginForm.More>
        </>
      ) : (
        <>
          <PluginForm.Value
            label="Issue"
            kind="number"
            value={issue}
            isRequired
            isFromFlowOnly
            onChange={(value) => change({ issue: value })}
          />
          {operation === "close" ? null : (
            <PluginForm.Text
              label="Comentário"
              value={text}
              isRequired
              onChange={(value) => change({ text: value })}
            />
          )}
        </>
      )}
      <PluginForm.Preview>
        {operation === "create" ? (
          <>
            Criar a issue <PluginForm.PreviewText value={title} />
          </>
        ) : null}
        {operation === "comment" ? (
          <>
            Comentar <PluginForm.PreviewText value={text} /> na issue {number}
          </>
        ) : null}
        {operation === "close" ? <>Fechar a issue {number}</> : null}
        {where}
      </PluginForm.Preview>
    </PluginForm>
  );
}
