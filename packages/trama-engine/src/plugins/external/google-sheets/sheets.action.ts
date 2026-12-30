import { z } from "zod";
import {
  type BlockResult,
  type BlockRun,
  type DeliveredField,
  defineOutput,
  failed,
  finished,
} from "../../../kernel/block.ts";
import type { ActionDescription } from "../../../kernel/description.ts";
import { type FlowData, type FlowField, fits } from "../../../model/data.ts";
import { listOf, namedItem } from "../../../model/list.ts";
import { perItem } from "../../../model/per-item.ts";
import {
  fieldNeededBy,
  fieldsNeededByText,
  isEmptyText,
  resolveCell,
  resolveText,
  resolveValue,
  textSourceSchema,
  valueSourceSchema,
} from "../../../model/value-source.ts";
import type { FlowTools } from "../../../ports/flow-tools.ts";
import type { GoogleFileFailure, SheetCell, SheetRow } from "../../../ports/google-files.ts";

const operationSchema = z.enum([
  "create",
  "add-row",
  "add-rows",
  "read-rows",
  "change-row",
  "delete-row",
  "delete",
]);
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
  /** Só ao mudar e apagar linha: o número dela. */
  row: valueSourceSchema.nullable().optional(),
  /** Para mudar ou apagar a cada item de uma lista. */
  each: z.string().nullable().optional(),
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

const isOnRow = (operation: SheetsOperation | null) =>
  operation === "change-row" || operation === "delete-row";

function isMissing(settings: SheetsActionSettings): boolean {
  const { operation, name, spreadsheet, columns, list, row = null } = settings;
  if (operation === null) return true;
  if (operation === "create") return isEmptyText(name);
  if (spreadsheet === null) return true;
  if (operation === "add-rows") return list === null;
  if (isOnRow(operation) && isEmptyText(row)) return true;
  if (operation === "add-row" || operation === "change-row") return columns.every(isEmptyText);
  return false;
}

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields(settings: SheetsActionSettings): FlowField[] {
  const { operation, name, columns, list, row = null, each = null } = settings;
  if (operation === "add-rows") return list === null ? [] : [{ name: list, kind: "list" }];
  if (operation === "read-rows" || operation === "delete") return [];
  if (each !== null) return [{ name: each, kind: "list" }];
  // Uma coluna com um dado só, que chegue vazio, fica em branco sem segurar o fluxo.
  const mixed = columns.filter((column) => column?.from === "template");
  return [
    ...fieldsNeededByText(operation === "create" ? name : null),
    ...(isOnRow(operation) ? fieldNeededBy(row, "number") : []),
    ...(operation === "delete-row" ? [] : mixed.flatMap(fieldsNeededByText)),
  ];
}

/** O que cada operação acrescenta ao que passa. */
function delivers({ operation, each = null }: SheetsActionSettings): DeliveredField[] {
  if (operation === null || operation === "delete" || each !== null) return [];
  const count = (name: string): DeliveredField => ({ name, kind: "number", example: null });
  if (operation === "read-rows") {
    return [{ name: "linhas", kind: "list", example: [] }, count("total")];
  }
  const written: DeliveredField[] = [
    { name: "planilha", kind: "text", example: null },
    { name: "link", kind: "text", example: null },
  ];
  return operation === "add-rows" ? [count("linhas_adicionadas"), ...written] : written;
}

type Run = BlockRun<SheetsActionSettings>;

async function readSheet({ settings, input, tools }: Run): Promise<BlockResult> {
  if (settings.spreadsheet === null) return failed("invalid-data");
  const read = await tools.files.readRows(settings.spreadsheet.id);
  if (typeof read === "string") return failedBy(read);
  if ("tooMany" in read) {
    return failed(
      "invalid-data",
      `A planilha tem ${read.tooMany} linhas; o limite é ${read.limit}.`,
    );
  }
  // O número da linha é o da planilha: a primeira é a dos títulos.
  const linhas = read.rows.map((row, index) => ({ linha: index + 2, ...row }));
  return finished({ ...input, linhas, total: linhas.length });
}

async function write({ settings, input, stepId, tools }: Run): Promise<BlockResult> {
  const { operation, spreadsheet } = settings;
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
  if (operation === "delete") {
    const outcome = await tools.files.removeFile(spreadsheet.id);
    return outcome === "done" ? finished(input) : failedBy(outcome);
  }
  if (operation !== "add-row") return writeRow({ settings, input, stepId, tools } as Run, cells);
  if (cells.every((cell) => cell === "")) {
    return failed("invalid-data", "Não chegou nada para pôr na linha.");
  }
  const row = { id: stepId, spreadsheetId: spreadsheet.id, cells };
  const outcome = await tools.files.addRow(row);
  if (typeof outcome === "string") return failedBy(outcome);
  return finished({ ...input, planilha: outcome.name, link: outcome.link });
}

/** Mudar ou apagar uma linha. Coluna não escrita fica como está. */
async function writeRow({ settings, input, tools }: Run, cells: SheetCell[]): Promise<BlockResult> {
  const { operation, spreadsheet, columns } = settings;
  const row = Number(resolveValue(settings.row ?? null, input));
  if (spreadsheet === null || !Number.isSafeInteger(row) || row < 2) {
    return failed("invalid-data", "Faltou o número da linha.");
  }
  const changed = cells.map((cell, index) => (isEmptyText(columns[index] ?? null) ? null : cell));
  const outcome =
    operation === "delete-row"
      ? await tools.files.removeRow(spreadsheet.id, row)
      : await tools.files.changeRow(spreadsheet.id, row, changed);
  if (typeof outcome === "string") return failedBy(outcome);
  return finished({ ...input, planilha: outcome.name, link: outcome.link });
}

const SHEET = {
  name: "spreadsheet",
  label: "Planilha",
  kind: "spreadsheet",
  required: true,
} as const;
const ROW = {
  name: "row",
  label: "Número da linha",
  kind: "number",
  required: true,
  example: "2 ou {linha}",
} as const;
const ON_ROW = { asksFirst: true, listKey: "each", fills: { row: "linha" } } as const;

const ACTIONS: ActionDescription[] = [
  {
    operation: "read-rows",
    title: "Buscar linhas",
    purpose: "Traz a lista `linhas`, com as colunas da planilha.",
    params: [SHEET],
  },
  {
    operation: "create",
    title: "Criar planilha",
    purpose: "Cria uma planilha nova.",
    asksFirst: true,
    params: [
      {
        name: "name",
        label: "Nome da planilha",
        kind: "text",
        required: true,
        example: "Contas {data}",
      },
      { name: "columns", label: "Títulos das colunas", kind: "rows", itemLabel: "Coluna" },
    ],
  },
  {
    operation: "add-row",
    title: "Adicionar linha",
    purpose: "Põe uma linha no fim.",
    asksFirst: true,
    listKey: "each",
    params: [
      SHEET,
      { name: "columns", label: "Valores", kind: "rows", itemLabel: "Coluna", required: true },
    ],
  },
  {
    operation: "add-rows",
    title: "Adicionar várias linhas",
    purpose: "Põe uma lista inteira, uma linha por item.",
    asksFirst: true,
    listKey: "list",
    params: [SHEET],
  },
  {
    ...ON_ROW,
    operation: "change-row",
    title: "Mudar linha",
    purpose: "Troca valores de uma linha.",
    params: [
      SHEET,
      ROW,
      {
        name: "columns",
        label: "Valores novos (vazio não muda)",
        kind: "rows",
        itemLabel: "Coluna",
        required: true,
      },
    ],
  },
  {
    ...ON_ROW,
    operation: "delete-row",
    deletes: true,
    title: "Apagar linha",
    purpose: "Apaga uma linha.",
    params: [SHEET, ROW],
  },
  {
    operation: "delete",
    deletes: true,
    title: "Apagar planilha",
    purpose: "Apaga a planilha inteira.",
    asksFirst: true,
    params: [SHEET],
  },
];

/** Action: cria e apaga planilhas; busca, põe, muda e apaga linhas. */
export const sheetsAction = defineOutput({
  type: "sheets-action",
  family: "output",
  isOutside: true,
  settings: settingsSchema,
  initialSettings: {
    operation: null,
    name: null,
    spreadsheet: null,
    columns: [null],
    list: null,
  },
  needsTask: false,
  actions: ACTIONS,
  reads: ({ operation }) => operation === "read-rows",
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  delivers,
  async run(context): Promise<BlockResult> {
    const { settings, input, stepId, tools } = context;
    if (settings.operation === "add-rows") return addList({ settings, input, stepId, tools });
    if (settings.operation === "read-rows") return readSheet(context);
    // De baixo para cima: apagar uma linha não muda o número das que faltam.
    const ordered = settings.operation === "delete-row" ? lastRowsFirst(context) : context;
    return perItem(ordered, settings.each ?? null, write);
  },
});

function lastRowsFirst(run: Run): Run {
  const { each = null, row } = run.settings;
  const items = each === null ? null : listOf(run.input, each);
  if (each === null || items === null || row?.from !== "field") return run;
  const numberOf = (item: unknown) => Number(namedItem(item as FlowData[string])?.[row.name]);
  const sorted = items.toSorted((first, second) => numberOf(second) - numberOf(first));
  return { ...run, input: { ...run.input, [each]: sorted } };
}
