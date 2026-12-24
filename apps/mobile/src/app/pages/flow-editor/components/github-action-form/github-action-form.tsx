import type {
  FlowField,
  FlowNodeOf,
  GitHubActionSettings,
  GitHubOperation,
} from "trama-engine/editor";
import { repositoryName } from "@/app/shared/github-phrases";
import { EachFields, type ItemList } from "../each-fields";
import { OperationChoice } from "../operation-choice";
import { PluginForm } from "../plugin-form";
import { RepositorySelect } from "../repository-select";

const OPERATIONS: ReadonlyArray<readonly [GitHubOperation, string, string, string]> = [
  ["list-pulls", "Listar pull requests", "os que estão abertos", "Pull request"],
  ["list-issues", "Listar issues", "as que estão abertas", "Issue"],
  ["create", "Criar issue", "uma issue nova", "Issue"],
  ["create-each", "Criar issues de uma lista", "uma por item, ou uma com todos", "Issue"],
  ["comment", "Comentar em uma issue", "a que chegou pelo fluxo", "Issue"],
  ["close", "Fechar issue", "a que chegou pelo fluxo", "Issue"],
];

const isListing = (operation: GitHubOperation) =>
  operation === "list-issues" || operation === "list-pulls";

type GitHubActionFormProps = {
  node: FlowNodeOf<"github-action">;
  incoming: readonly FlowField[];
  lists: readonly ItemList[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"github-action">) => void;
};

/** A Action do GitHub: primeiro o que fazer, depois o repositório e cada campo. */
export function GitHubActionForm(props: GitHubActionFormProps) {
  const { node, incoming, lists, isNew, onChange } = props;
  const { operation, repository, title, text, issue, list, mode } = node.settings;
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
          onChange({
            ...node,
            // Listar só lê: não precisa do ok. Escrever no GitHub volta a pedir.
            asksFirst: !isListing(choice),
            settings: {
              ...node.settings,
              operation: choice,
              title:
                choice === "create" && arrives("titulo", "text")
                  ? { from: "field", name: "titulo" }
                  : null,
              issue:
                (choice === "comment" || choice === "close") && arrives("numero", "number")
                  ? { from: "field", name: "numero" }
                  : null,
            },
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
        onSwap={() => change({ operation: null, title: null, text: null, list: null })}
      />
      <RepositorySelect value={repository} onChange={(value) => change({ repository: value })} />
      {operation === "create-each" ? (
        <EachFields
          list={list}
          mode={mode}
          lists={lists}
          incoming={incoming}
          explanations={{
            once: "O GitHub não cria várias de uma vez: sai uma issue só, com os itens no texto.",
            each: "Cria uma issue por item, até 30: se uma falhar, as outras continuam.",
          }}
          onList={(name) => change({ list: name, title: null, text: null })}
          // Os campos mudam de origem entre um modo e outro: recomeçam.
          onMode={(next) => change({ mode: next, title: null, text: null })}
        >
          {(columns) => (
            <>
              <PluginForm
                plugin="github"
                incoming={mode === "each" ? columns : incoming}
                showsMissing={!isNew}
              >
                <PluginForm.Text
                  label={mode === "each" ? "Título de cada issue" : "Título da issue"}
                  value={title}
                  isRequired
                  onChange={(value) => change({ title: value })}
                />
              </PluginForm>
              <PluginForm plugin="github" incoming={columns} showsMissing={!isNew}>
                <PluginForm.Text
                  label={mode === "each" ? "Texto de cada issue" : "Linha de cada item"}
                  value={text}
                  isRequired={mode === "once"}
                  onChange={(value) => change({ text: value })}
                />
              </PluginForm>
            </>
          )}
        </EachFields>
      ) : isListing(operation) ? (
        <p className="small muted">
          Sai uma lista com numero, titulo, autor, link e criado, para os próximos Nodes.
        </p>
      ) : operation === "create" ? (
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
        {operation === "list-issues" ? <>Listar as issues abertas</> : null}
        {operation === "list-pulls" ? <>Listar os pull requests abertos</> : null}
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
