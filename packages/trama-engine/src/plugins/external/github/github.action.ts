import { z } from "zod";
import { type BlockResult, defineOutput, failed, finished } from "../../../kernel/block.ts";
import type { FlowData, FlowField } from "../../../model/data.ts";
import { actOnEach, eachModeSchema, itemsOf } from "../../../model/each.ts";
import {
  fieldNeededBy,
  fieldsNeededByText,
  isEmptyText,
  resolveText,
  resolveValue,
  textSourceSchema,
  valueSourceSchema,
} from "../../../model/value-source.ts";
import type { FlowTools } from "../../../ports/flow-tools.ts";
import type { GitHubFailure } from "../../../ports/github.ts";

const operationSchema = z.enum(["create", "create-each", "comment", "close"]);
export type GitHubOperation = z.output<typeof operationSchema>;

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  operation: operationSchema.nullable(),
  /** `dono/nome`; `null` enquanto a pessoa não escolheu. */
  repository: z.string().nullable(),
  /** Só ao criar. */
  title: textSourceSchema.nullable(),
  /** O texto da issue nova (pode ficar vazio) ou do comentário. */
  text: textSourceSchema.nullable(),
  /** Só ao comentar e fechar: o campo que traz o número da issue. */
  issue: valueSourceSchema.nullable(),
  /*
   * Só em "para cada item". A cada item, `title` e `text` leem as colunas do item. De uma vez, sai uma
   * issue só: `title` lê o que chega e `text` é a linha de cada item no texto dela.
   */
  list: z.string().nullable().default(null),
  mode: eachModeSchema.default("once"),
});
export type GitHubActionSettings = z.output<typeof settingsSchema>;

const FAILURES = {
  "issue-not-found": "issue-not-found",
  "not-allowed": "github-not-allowed",
  "not-connected": "github-not-connected",
} as const;

const failedBy = (failure: GitHubFailure) => failed(FAILURES[failure]);

function isMissing(settings: GitHubActionSettings): boolean {
  const { operation, repository, title, text, issue, list, mode } = settings;
  if (operation === null || repository === null) return true;
  if (operation === "create-each") {
    return list === null || isEmptyText(title) || (mode === "once" && isEmptyText(text));
  }
  if (operation === "create") return isEmptyText(title);
  return isEmptyText(issue) || (operation === "comment" && isEmptyText(text));
}

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields(settings: GitHubActionSettings): FlowField[] {
  const { operation, title, text, issue, list, mode } = settings;
  if (operation === "create-each") {
    const needed = list === null ? [] : [{ name: list, kind: "list" as const }];
    return [...needed, ...(mode === "once" ? fieldsNeededByText(title) : [])];
  }
  // O texto da issue nova é opcional: um campo só, que chegue vazio, não segura o fluxo.
  const isOptionalText = operation === "create" && text?.from !== "template";
  return [
    ...fieldsNeededByText(operation === "create" ? title : null),
    ...fieldsNeededByText(operation === "close" || isOptionalText ? null : text),
    ...fieldNeededBy(operation === "create" ? null : issue, "number"),
  ];
}

/** Poucas, porque o GitHub não tem pedido em lote e limita quem cria muitas seguidas. */
const MAX_ISSUES = 30;
/** De uma vez é uma issue só: cabem mais itens. */
const MAX_LINES = 200;

type EachRun = {
  settings: GitHubActionSettings;
  repository: string;
  input: FlowData;
  stepId: string;
  github: FlowTools["github"];
};

/** Uma issue por item. Sem acesso ao repositório, para no primeiro; o resto segue até o fim. */
async function issuePerItem({ settings, repository, input, stepId, github }: EachRun) {
  const items = itemsOf(input, settings.list, MAX_ISSUES);
  if (typeof items === "string") return failed("invalid-data", items);
  let refused: GitHubFailure | null = null;
  const report = await actOnEach(items, async (item, index) => {
    if (refused !== null) return "não tentado";
    const title = resolveText(settings.title, item);
    if (title === null) return "sem título";
    const body = resolveText(settings.text, item);
    const id = `${stepId}:${index}`;
    const outcome = await github.create({ id, repository, title, body });
    if (typeof outcome !== "string") return null;
    refused = outcome;
    return "o GitHub recusou";
  });
  if (refused !== null) return failedBy(refused);
  return report === null
    ? finished({ ...input, issues_criadas: items.length })
    : failed("invalid-data", report);
}

/** Uma issue só, com uma linha por item. */
async function issueWithItems({ settings, repository, input, stepId, github }: EachRun) {
  const items = itemsOf(input, settings.list, MAX_LINES);
  if (typeof items === "string") return failed("invalid-data", items);
  // Uma lista vazia não é erro: não há o que contar.
  if (items.length === 0) return finished({ ...input, issues_criadas: 0 });
  const title = resolveText(settings.title, input);
  if (title === null) return failed("missing-title");
  const lines = items.flatMap((item) => resolveText(settings.text, item) ?? []);
  const body = lines.map((line) => `- ${line}`).join("\n");
  const outcome = await github.create({ id: stepId, repository, title, body });
  if (typeof outcome === "string") return failedBy(outcome);
  const { number, link } = outcome;
  return finished({ ...input, issues_criadas: 1, titulo: title, numero: number, link });
}

/** Action: cria uma issue, ou comenta ou fecha a que chegou pelo fluxo. */
export const gitHubAction = defineOutput({
  type: "github-action",
  family: "output",
  settings: settingsSchema,
  initialSettings: {
    operation: null,
    repository: null,
    title: null,
    text: null,
    issue: null,
    list: null,
    mode: "once",
  },
  // Escreve fora do Prumo: nasce pedindo o ok.
  initialAsksFirst: true,
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  async run({ settings, input, stepId, tools }): Promise<BlockResult> {
    const { operation, repository } = settings;
    if (operation === null || repository === null) return failed("invalid-data");
    if (operation === "create-each") {
      const run = { settings, repository, input, stepId, github: tools.github };
      return settings.mode === "each" ? issuePerItem(run) : issueWithItems(run);
    }
    const where = { id: stepId, repository };
    const text = resolveText(settings.text, input);
    if (operation === "create") {
      const title = resolveText(settings.title, input);
      if (title === null) return failed("missing-title");
      const outcome = await tools.github.create({ ...where, title, body: text });
      if (typeof outcome === "string") return failedBy(outcome);
      return finished({ ...input, titulo: title, numero: outcome.number, link: outcome.link });
    }
    const number = resolveValue(settings.issue, input);
    if (typeof number !== "number" || !Number.isSafeInteger(number) || number <= 0) {
      return failed("issue-not-found");
    }
    if (operation === "comment" && text === null) return failed("invalid-data", "Faltou o texto.");
    const outcome =
      operation === "comment"
        ? await tools.github.comment({ ...where, number, body: text ?? "" })
        : await tools.github.close({ ...where, number });
    return outcome === "done" ? finished({ ...input, numero: number }) : failedBy(outcome);
  },
});
