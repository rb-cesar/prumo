import { z } from "zod";
import { type BlockResult, defineOutput, failed, finished } from "../../../kernel/block.ts";
import type { FlowField } from "../../../model/data.ts";
import {
  fieldsNeededByText,
  isEmptyText,
  resolveCell,
  resolveText,
  textSourceSchema,
} from "../../../model/value-source.ts";
import type { GoogleFileFailure } from "../../../ports/google-files.ts";

const operationSchema = z.enum(["create", "add-row"]);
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
});
export type SheetsActionSettings = z.output<typeof settingsSchema>;

const FAILURES = {
  "spreadsheet-not-found": "spreadsheet-not-found",
  "not-allowed": "files-not-allowed",
  "not-connected": "files-not-connected",
} as const;

const failedBy = (failure: GoogleFileFailure) => failed(FAILURES[failure]);

function isMissing({ operation, name, spreadsheet, columns }: SheetsActionSettings): boolean {
  if (operation === null) return true;
  if (operation === "create") return isEmptyText(name);
  return spreadsheet === null || columns.every(isEmptyText);
}

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields({ operation, name, columns }: SheetsActionSettings): FlowField[] {
  // Uma coluna com um dado só, que chegue vazio, fica em branco sem segurar o fluxo.
  const mixed = columns.filter((column) => column?.from === "template");
  return [
    ...fieldsNeededByText(operation === "create" ? name : null),
    ...mixed.flatMap(fieldsNeededByText),
  ];
}

/** Action: cria uma planilha, ou põe uma linha numa que o Prumo criou. */
export const sheetsAction = defineOutput({
  type: "sheets-action",
  family: "output",
  settings: settingsSchema,
  initialSettings: { operation: null, name: null, spreadsheet: null, columns: [null] },
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  async run({ settings, input, stepId, tools }): Promise<BlockResult> {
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
    if (cells.every((cell) => cell === "")) {
      return failed("invalid-data", "Não chegou nada para pôr na linha.");
    }
    const row = { id: stepId, spreadsheetId: spreadsheet.id, cells };
    const outcome = await tools.files.addRow(row);
    if (typeof outcome === "string") return failedBy(outcome);
    return finished({ ...input, planilha: outcome.name, link: outcome.link });
  },
});
