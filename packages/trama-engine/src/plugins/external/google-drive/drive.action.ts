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
import type { FlowField } from "../../../model/data.ts";
import { perItem } from "../../../model/per-item.ts";
import {
  fieldsNeededByText,
  isEmptyText,
  resolveText,
  textSourceSchema,
} from "../../../model/value-source.ts";
import type { GoogleFileFailure } from "../../../ports/google-files.ts";

const operationSchema = z.enum(["create", "list", "read", "change", "delete"]);
export type DriveOperation = z.output<typeof operationSchema>;

const settingsSchema = z.object({
  /** Os fluxos salvos antes só criavam. */
  operation: operationSchema.optional(),
  name: textSourceSchema.nullable(),
  /** O conteúdo, linha por linha. */
  lines: z.array(textSourceSchema.nullable()),
  /** Só ao ler, mudar e apagar: qual arquivo. */
  file: textSourceSchema.nullable().optional(),
  /** Para agir a cada item de uma lista. */
  list: z.string().nullable().optional(),
});
export type DriveActionSettings = z.output<typeof settingsSchema>;

function isMissing(settings: DriveActionSettings): boolean {
  const { operation = "create", name, lines, file = null } = settings;
  if (operation === "list") return false;
  if (operation === "create") return isEmptyText(name) || lines.every(isEmptyText);
  if (isEmptyText(file)) return true;
  return operation === "change" && isEmptyText(name) && lines.every(isEmptyText);
}

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields(settings: DriveActionSettings): FlowField[] {
  const { operation = "create", name, lines, file = null, list = null } = settings;
  if (operation === "list") return [];
  if (list !== null) return [{ name: list, kind: "list" }];
  if (operation === "read" || operation === "delete") return fieldsNeededByText(file);
  const mixed = lines.filter((line) => line?.from === "template");
  const which = operation === "change" ? fieldsNeededByText(file) : [];
  return [...which, ...fieldsNeededByText(name), ...mixed.flatMap(fieldsNeededByText)];
}

function delivers({ operation = "create", list = null }: DriveActionSettings): DeliveredField[] {
  if (operation === "list") {
    return [
      { name: "arquivos", kind: "list", example: [] },
      { name: "total", kind: "number", example: null },
    ];
  }
  if (operation === "delete" || list !== null) return [];
  const written: DeliveredField[] = [
    { name: "arquivo", kind: "text", example: null },
    { name: "link", kind: "text", example: null },
  ];
  if (operation !== "read") return written;
  return [...written, { name: "conteudo", kind: "text", example: null }];
}

const failedBy = (failure: GoogleFileFailure) =>
  failure === "spreadsheet-not-found"
    ? failed("invalid-data", "O arquivo não existe mais.")
    : failed(failure === "not-allowed" ? "files-not-allowed" : "files-not-connected");

/** Sem extensão no nome, o arquivo é um `.txt`. */
const fileNameOf = (name: string) => (/\.[a-z0-9]{1,5}$/i.test(name) ? name : `${name}.txt`);

async function act({ settings, input, stepId, tools }: BlockRun<DriveActionSettings>) {
  const { operation = "create" } = settings;
  const name = resolveText(settings.name, input);
  const content = settings.lines
    .map((line) => resolveText(line, input) ?? "")
    .join("\n")
    .trim();
  if (operation === "create") {
    if (name === null) return failed("missing-title");
    if (content === "") return failed("invalid-data", "Não chegou nada para escrever.");
    const file = { id: stepId, name: fileNameOf(name), content };
    const outcome = await tools.files.createTextFile(file);
    if (typeof outcome === "string") return failedBy(outcome);
    return finished({ ...input, arquivo: outcome.name, link: outcome.link });
  }
  const fileId = resolveText(settings.file ?? null, input);
  if (fileId === null) return failed("invalid-data", "Faltou o arquivo.");
  if (operation === "delete") {
    const outcome = await tools.files.removeFile(fileId);
    return outcome === "done" ? finished(input) : failedBy(outcome);
  }
  const outcome =
    operation === "read"
      ? await tools.files.readFile(fileId)
      : await tools.files.changeFile(fileId, {
          name: name === null ? null : fileNameOf(name),
          content: content === "" ? null : content,
        });
  if (typeof outcome === "string") return failedBy(outcome);
  const { name: arquivo, link, ...rest } = outcome;
  return finished({ ...input, ...rest, arquivo, link });
}

const FILE = {
  name: "file",
  label: "Qual arquivo",
  kind: "text",
  required: true,
  example: "{arquivo_id}",
} as const;
const NAME = { name: "name", label: "Nome", kind: "text", example: "Resumo {data}" } as const;
const LINES = { name: "lines", label: "Conteúdo", kind: "rows", itemLabel: "Linha" } as const;
const ON_FILE = { listKey: "list", fills: { file: "arquivo_id" } } as const;

const ACTIONS: ActionDescription[] = [
  {
    operation: "list",
    title: "Buscar arquivos",
    purpose: "Traz a lista `arquivos` (arquivo_id, arquivo, link).",
    params: [],
  },
  { ...ON_FILE, operation: "read", title: "Ler arquivo", purpose: "Lê o texto.", params: [FILE] },
  {
    operation: "create",
    title: "Criar arquivo",
    purpose: "Cria um arquivo de texto.",
    asksFirst: true,
    listKey: "list",
    params: [
      { ...NAME, required: true },
      { ...LINES, required: true },
    ],
  },
  {
    ...ON_FILE,
    operation: "change",
    title: "Mudar arquivo",
    purpose: "Troca o nome ou o texto.",
    asksFirst: true,
    params: [FILE, NAME, LINES],
  },
  {
    ...ON_FILE,
    operation: "delete",
    deletes: true,
    title: "Apagar arquivo",
    purpose: "Apaga o arquivo.",
    asksFirst: true,
    params: [FILE],
  },
];

/** Action: cria, busca, lê, muda e apaga arquivos de texto no Drive. */
export const driveAction = defineOutput({
  type: "drive-action",
  family: "output",
  isOutside: true,
  settings: settingsSchema,
  initialSettings: { name: null, lines: [null] },
  needsTask: false,
  actions: ACTIONS,
  reads: ({ operation }) => operation === "list" || operation === "read",
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  delivers,
  async run(context): Promise<BlockResult> {
    const { settings, input, tools } = context;
    if (settings.operation !== "list") return perItem(context, settings.list ?? null, act);
    const arquivos = await tools.files.listFiles();
    if (typeof arquivos === "string") return failedBy(arquivos);
    return finished({ ...input, arquivos, total: arquivos.length });
  },
});
