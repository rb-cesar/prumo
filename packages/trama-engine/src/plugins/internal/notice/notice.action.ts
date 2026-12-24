import { z } from "zod";
import { defineOutput, failed, finished } from "../../../kernel/block.ts";
import {
  fieldNeededBy,
  isBlank,
  resolveValue,
  valueSourceSchema,
} from "../../../model/value-source.ts";

/** Action: mostra uma mensagem no Prumo, na hora. */
export const noticeAction = defineOutput({
  type: "notice-action",
  family: "output",
  /** `null` enquanto a pessoa não escolheu. */
  settings: z.object({ message: valueSourceSchema.nullable() }),
  initialSettings: { message: null },
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: ({ message }) => message === null || isBlank(message),
  needs: ({ message }) => fieldNeededBy(message, "text"),
  async run({ settings, input, stepId, tools }) {
    const text = String(resolveValue(settings.message, input) ?? "").trim();
    if (text === "") return failed("missing-title");
    const wasAccepted = await tools.notices.send({ id: stepId, text, at: null });
    return wasAccepted ? finished(input) : failed("notices-not-allowed");
  },
});
