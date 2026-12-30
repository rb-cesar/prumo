import { z } from "zod";
import { type BlockResult, defineOutput, failed, finished } from "../../../kernel/block.ts";
import type { FlowField } from "../../../model/data.ts";
import {
  fieldsNeededByText,
  isEmptyText,
  resolveText,
  textSourceSchema,
} from "../../../model/value-source.ts";

const settingsSchema = z.object({
  name: textSourceSchema.nullable(),
  /** O conteúdo, linha por linha. */
  lines: z.array(textSourceSchema.nullable()),
});
export type DriveActionSettings = z.output<typeof settingsSchema>;

const isMissing = ({ name, lines }: DriveActionSettings) =>
  isEmptyText(name) || lines.every(isEmptyText);

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields({ name, lines }: DriveActionSettings): FlowField[] {
  const mixed = lines.filter((line) => line?.from === "template");
  return [...fieldsNeededByText(name), ...mixed.flatMap(fieldsNeededByText)];
}

/** Sem extensão no nome, o arquivo é um `.txt`. */
const fileNameOf = (name: string) => (/\.[a-z0-9]{1,5}$/i.test(name) ? name : `${name}.txt`);

/** Action: cria um arquivo de texto no Drive. */
export const driveAction = defineOutput({
  type: "drive-action",
  family: "output",
  settings: settingsSchema,
  initialSettings: { name: null, lines: [null] },
  delivers: () => [
    { name: "arquivo", kind: "text", example: null },
    { name: "link", kind: "text", example: null },
  ],
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  async run({ settings, input, stepId, tools }): Promise<BlockResult> {
    const name = resolveText(settings.name, input);
    if (name === null) return failed("missing-title");
    const content = settings.lines
      .map((line) => resolveText(line, input) ?? "")
      .join("\n")
      .trim();
    if (content === "") return failed("invalid-data", "Não chegou nada para escrever.");
    const file = { id: stepId, name: fileNameOf(name), content };
    const outcome = await tools.files.createTextFile(file);
    if (typeof outcome === "string") {
      return failed(outcome === "not-allowed" ? "files-not-allowed" : "files-not-connected");
    }
    return finished({ ...input, arquivo: outcome.name, link: outcome.link });
  },
});
