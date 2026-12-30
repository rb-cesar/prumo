import type {
  FlowField,
  FlowNodeOf,
  SheetsActionSettings,
  SheetsOperation,
} from "trama-engine/editor";
import { OperationChoice } from "../operation-choice";
import { PluginForm } from "../plugin-form";
import { ListSelect } from "../plugin-form/list-select";
import { SpreadsheetSelect } from "../spreadsheet-select";

const OPERATIONS: ReadonlyArray<readonly [SheetsOperation, string, string, string]> = [
  ["add-row", "Adicionar linha", "numa planilha do Prumo", "Linha"],
  ["add-rows", "Adicionar várias linhas", "uma por item de uma lista", "Linha"],
  ["create", "Criar planilha", "uma planilha nova", "Planilha"],
];

type SheetsActionFormProps = {
  node: FlowNodeOf<"sheets-action">;
  incoming: readonly FlowField[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"sheets-action">) => void;
};

/** A Action das Planilhas: primeiro o que fazer, depois a planilha e cada coluna. */
export function SheetsActionForm({ node, incoming, isNew, onChange }: SheetsActionFormProps) {
  const { operation, name, spreadsheet, columns, list } = node.settings;
  const change = (settings: Partial<SheetsActionSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  if (operation === null) {
    return (
      <OperationChoice
        question="O que fazer nas planilhas?"
        operations={OPERATIONS}
        onPick={(choice) => change({ operation: choice })}
      />
    );
  }

  const isCreating = operation === "create";
  return (
    <PluginForm plugin="sheets" incoming={incoming} showsMissing={!isNew}>
      <PluginForm.Operation
        title={OPERATIONS.find(([value]) => value === operation)?.[1] ?? ""}
        onSwap={() => change({ operation: null, columns: [null], list: null })}
      />
      {isCreating ? (
        <>
          <PluginForm.Text
            label="Nome da planilha"
            value={name}
            isRequired
            onChange={(value) => change({ name: value })}
          />
          <p className="small muted">Títulos das colunas, se quiser.</p>
        </>
      ) : (
        <SpreadsheetSelect
          value={spreadsheet}
          onChange={(value) => change({ spreadsheet: value })}
        />
      )}
      {operation === "add-rows" ? (
        <>
          <ListSelect
            value={list}
            lists={incoming.filter((field) => field.kind === "list")}
            incoming={incoming}
            onChange={(value) => change({ list: value })}
          />
          <p className="small muted">
            Cada nome da lista vai para a coluna de mesmo título. Numa planilha sem títulos, os
            nomes viram a primeira linha.
          </p>
        </>
      ) : (
        <PluginForm.TextList
          itemName="Coluna"
          addLabel="+ Coluna"
          items={columns}
          onChange={(value) => change({ columns: value })}
        />
      )}
      <PluginForm.Preview>
        {isCreating ? (
          <>
            Criar a planilha <PluginForm.PreviewText value={name} />.
          </>
        ) : operation === "add-rows" ? (
          <>
            Pôr a lista {list ?? "…"} na planilha {spreadsheet?.name ?? "…"}.
          </>
        ) : (
          <>Pôr uma linha na planilha {spreadsheet?.name ?? "…"}.</>
        )}
      </PluginForm.Preview>
    </PluginForm>
  );
}
