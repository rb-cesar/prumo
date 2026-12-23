import type {
  FlowField,
  FlowNodeOf,
  GitHubActionSettings,
  GitHubOperation,
} from "trama-engine/editor";
import { OperationChoice } from "../operation-choice";
import { RepositorySelect } from "../repository-select";
import { ValueField } from "../value-field";

const OPERATIONS: ReadonlyArray<readonly [GitHubOperation, string, string]> = [
  ["create", "Criar issue", "uma issue nova"],
  ["comment", "Comentar em uma issue", "a que chegou pelo fluxo"],
  ["close", "Fechar issue", "a que chegou pelo fluxo"],
];

type GitHubActionFormProps = {
  node: FlowNodeOf<"github-action">;
  incoming: readonly FlowField[];
  onChange: (node: FlowNodeOf<"github-action">) => void;
};

/** A Action do GitHub: primeiro o que fazer, depois o repositório e cada campo. */
export function GitHubActionForm({ node, incoming, onChange }: GitHubActionFormProps) {
  const { operation, repository, title, text, issue } = node.settings;
  const change = (settings: Partial<GitHubActionSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  if (operation === null) {
    /** Se o número já chega pelo fluxo, vem escolhido. */
    const arrived = incoming.some((field) => field.name === "numero");
    return (
      <OperationChoice
        question="O que fazer no repositório?"
        operations={OPERATIONS}
        onPick={(choice) =>
          change({
            operation: choice,
            issue: choice !== "create" && arrived ? { from: "field", name: "numero" } : null,
          })
        }
      />
    );
  }

  const isNew = operation === "create";
  return (
    <>
      {isNew ? null : (
        <p className="small muted">Precisa do número de uma issue que chegue pelo fluxo.</p>
      )}
      <RepositorySelect value={repository} onChange={(value) => change({ repository: value })} />
      {isNew ? (
        <ValueField
          label="Título"
          fixedLabel="Texto do título"
          kind="text"
          value={title}
          incoming={incoming}
          onChange={(value) => change({ title: value })}
        />
      ) : (
        <ValueField
          label="Issue"
          fixedLabel="Número"
          kind="number"
          value={issue}
          incoming={incoming}
          isFromFlowOnly
          onChange={(value) => change({ issue: value })}
        />
      )}
      {operation === "close" ? null : (
        <ValueField
          label={isNew ? "Texto" : "Comentário"}
          fixedLabel={isNew ? "Texto da issue" : "Texto do comentário"}
          kind="text"
          value={text}
          incoming={incoming}
          emptyText={isNew ? "Vazio" : "Escolher…"}
          onChange={(value) => change({ text: value })}
        />
      )}
    </>
  );
}
