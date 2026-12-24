import { z } from "zod";
import { type BlockResult, defineOutput, failed, finished } from "../../../kernel/block.ts";
import type { FlowField } from "../../../model/data.ts";
import {
  fieldNeededBy,
  fieldsNeededByText,
  isEmptyText,
  resolveText,
  resolveValue,
  textSourceSchema,
  valueSourceSchema,
} from "../../../model/value-source.ts";
import type { GitHubFailure } from "../../../ports/github.ts";

const operationSchema = z.enum(["create", "comment", "close"]);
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
});
export type GitHubActionSettings = z.output<typeof settingsSchema>;

const FAILURES = {
  "issue-not-found": "issue-not-found",
  "not-allowed": "github-not-allowed",
  "not-connected": "github-not-connected",
} as const;

const failedBy = (failure: GitHubFailure) => failed(FAILURES[failure]);

function isMissing({ operation, repository, title, text, issue }: GitHubActionSettings): boolean {
  if (operation === null || repository === null) return true;
  if (operation === "create") return isEmptyText(title);
  return isEmptyText(issue) || (operation === "comment" && isEmptyText(text));
}

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields({ operation, title, text, issue }: GitHubActionSettings): FlowField[] {
  // O texto da issue nova é opcional: um campo só, que chegue vazio, não segura o fluxo.
  const isOptionalText = operation === "create" && text?.from !== "template";
  return [
    ...fieldsNeededByText(operation === "create" ? title : null),
    ...fieldsNeededByText(operation === "close" || isOptionalText ? null : text),
    ...fieldNeededBy(operation === "create" ? null : issue, "number"),
  ];
}

/** Action: cria uma issue, ou comenta ou fecha a que chegou pelo fluxo. */
export const gitHubAction = defineOutput({
  type: "github-action",
  family: "output",
  settings: settingsSchema,
  initialSettings: { operation: null, repository: null, title: null, text: null, issue: null },
  // Escreve fora do Prumo: nasce pedindo o ok.
  initialAsksFirst: true,
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  async run({ settings, input, stepId, tools }): Promise<BlockResult> {
    const { operation, repository } = settings;
    if (operation === null || repository === null) return failed("invalid-data");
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
