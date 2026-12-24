import { z } from "zod";
import {
  type BlockResult,
  type DeliveredField,
  defineOutput,
  failed,
  finished,
} from "../../../kernel/block.ts";
import { type FlowData, type FlowField, fits } from "../../../model/data.ts";
import { listOf } from "../../../model/list.ts";
import {
  fieldsNeededByText,
  isEmptyText,
  resolveCell,
  resolveText,
  textSourceSchema,
} from "../../../model/value-source.ts";
import type { FlowTools } from "../../../ports/flow-tools.ts";
import type { GoogleFileFailure, SheetCell, SheetRow } from "../../../ports/google-files.ts";

const operationSchema = z.enum(["create", "add-row", "add-rows"]);
export type SheetsOperation = z.output<typeof operationSchema>;

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  operation: operationSchema.nullable(),
  /** Só ao criar: o nome da planilha nova. */
  name: textSourceSchema.nullable(),
  /** Só ao pôr linha: em qual planilha. O nome fica junto para a frase não depender da conexão. */
  spreadsheet: z.object({ id: z.string(), name: z.string() }).nullable(),
  /** Uma por coluna: os valores da linha nova, ou os títulos da planilha nova. */
  columns: z.array(textSourceSchema.nullable()),
  /** Só ao pôr várias linhas: o campo que traz a lista. */
  list: z.string().nullable().default(null),
});
export type SheetsActionSettings = z.output<typeof settingsSchema>;

const FAILURES = {
  "spreadsheet-not-found": "spreadsheet-not-found",
  "not-allowed": "files-not-allowed",
  "not-connected": "files-not-connected",
} as const;

/** O Google aceita mais, mas um engano não pode encher a planilha. */
const MAX_ROWS = 500;

/** A data se lê como nos outros campos; o vazio vira célula em branco. */
function cellOf(value: unknown): SheetCell {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  const written = String(value);
  return fits(written, "date") ? written.split("-").reverse().join("/") : written;
}

/** Cada item vira uma linha: com nomes, pelas colunas; em ordem (`[]`) ou simples, como está. */
function rowsOf(items: ReadonlyArray<FlowData[string]>): SheetRow[] | null {
  const rows = items.map((item): SheetRow => {
    if (Array.isArray(item)) return item.map(cellOf);
    if (typeof item !== "object" || item === null) return [cellOf(item)];
    return Object.fromEntries(Object.entries(item).map(([name, value]) => [name, cellOf(value)]));
  });
  const named = rows.filter((row) => !Array.isArray(row)).length;
  return named === 0 || named === rows.length ? rows : null;
}

type ListRows = {
  settings: SheetsActionSettings;
  input: FlowData;
  stepId: string;
  tools: FlowTools;
};

async function addList({ settings, input, stepId, tools }: ListRows): Promise<BlockResult> {
  const { spreadsheet, list } = settings;
  const items = list === null ? null : listOf(input, list);
  if (spreadsheet === null || items === null) {
    return failed("invalid-data", "Não chegou a lista para pôr na planilha.");
  }
  if (items.length > MAX_ROWS) {
    return failed("invalid-data", `A lista tem ${items.length} itens; o limite é ${MAX_ROWS}.`);
  }
  const rows = rowsOf(items);
  if (rows === null) {
    return failed("invalid-data", "A lista mistura itens com e sem nome de coluna.");
  }
  const added = { ...input, linhas_adicionadas: rows.length };
  // Uma lista vazia não é erro: não há o que pôr.
  if (rows.length === 0) return finished({ ...added, planilha: spreadsheet.name });
  const outcome = await tools.files.addRows({ id: stepId, spreadsheetId: spreadsheet.id, rows });
  if (typeof outcome === "string") return failedBy(outcome);
  if ("missingColumn" in outcome) {
    return failed("invalid-data", `A planilha não tem a coluna “${outcome.missingColumn}”.`);
  }
  return finished({ ...added, planilha: outcome.name, link: outcome.link });
}

const failedBy = (failure: GoogleFileFailure) => failed(FAILURES[failure]);

function isMissing(settings: SheetsActionSettings): boolean {
  const { operation, name, spreadsheet, columns, list } = settings;
  if (operation === null) return true;
  if (operation === "add-rows") return spreadsheet === null || list === null;
  if (operation === "create") return isEmptyText(name);
  return spreadsheet === null || columns.every(isEmptyText);
}

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields({ operation, name, columns, list }: SheetsActionSettings): FlowField[] {
  if (operation === "add-rows") return list === null ? [] : [{ name: list, kind: "list" }];
  // Uma coluna com um dado só, que chegue vazio, fica em branco sem segurar o fluxo.
  const mixed = columns.filter((column) => column?.from === "template");
  return [
    ...fieldsNeededByText(operation === "create" ? name : null),
    ...mixed.flatMap(fieldsNeededByText),
  ];
}

/** O que cada operação acrescenta ao que passa. */
function delivers({ operation }: SheetsActionSettings): DeliveredField[] {
  if (operation === null) return [];
  const written: DeliveredField[] = [
    { name: "planilha", kind: "text", example: null },
    { name: "link", kind: "text", example: null },
  ];
  const count: DeliveredField = { name: "linhas_adicionadas", kind: "number", example: null };
  return operation === "add-rows" ? [count, ...written] : written;
}

/** Action: cria uma planilha, ou põe uma linha numa que o Prumo criou. */
export const sheetsAction = defineOutput({
  type: "sheets-action",
  family: "output",
  settings: settingsSchema,
  initialSettings: { operation: null, name: null, spreadsheet: null, columns: [null], list: null },
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  delivers,
  async run({ settings, input, stepId, tools }): Promise<BlockResult> {
    const { operation, spreadsheet } = settings;
    if (operation === "add-rows") return addList({ settings, input, stepId, tools });
    const cells = settings.columns.map((column) => resolveCell(column, input));
    if (operation === "create") {
      const name = resolveText(settings.name, input);
      if (name === null) return failed("missing-title");
      const header = cells.every((cell) => cell === "") ? [] : cells;
      const outcome = await tools.files.createSpreadsheet({ id: stepId, name, header });
      if (typeof outcome === "string") return failedBy(outcome);
      return finished({ ...input, planilha: outcome.name, link: outcome.link });
    }
    if (operation === null || spreadsheet === null) return failed("invalid-data");
    if (cells.every((cell) => cell === "")) {
      return failed("invalid-data", "Não chegou nada para pôr na linha.");
    }
    const row = { id: stepId, spreadsheetId: spreadsheet.id, cells };
    const outcome = await tools.files.addRow(row);
    if (typeof outcome === "string") return failedBy(outcome);
    return finished({ ...input, planilha: outcome.name, link: outcome.link });
  },
});
