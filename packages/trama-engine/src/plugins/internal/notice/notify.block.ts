import { z } from "zod";
import { defineOutput, failed, finished } from "../../../kernel/block.ts";
import { FIELDS, textOf } from "../../../model/data.ts";
import { momentAt } from "../../../model/moments.ts";

const noticeTimeSchema = z.enum(["now", "at-18", "tomorrow-morning"]);
export type NoticeTime = z.output<typeof noticeTimeSchema>;

const EVENING_HOUR = 18;
const MORNING_HOUR = 8;

/** `null` é agora. Depois das 18h, "às 18:00" é o do dia seguinte. */
function momentOf(time: NoticeTime, now: Date, timeZone: string | undefined): Date | null {
  if (time === "now") return null;
  if (time === "tomorrow-morning") return momentAt(now, 1, MORNING_HOUR, 0, timeZone);
  const thisEvening = momentAt(now, 0, EVENING_HOUR, 0, timeZone);
  return now < thisEvening ? thisEvening : momentAt(now, 1, EVENING_HOUR, 0, timeZone);
}

/** Saída: um aviso no celular. Marcado para depois, aparece mesmo com o app fechado. */
export const notifyBlock = defineOutput({
  type: "notify",
  family: "output",
  settings: z.object({
    time: noticeTimeSchema,
    /** `null` usa o título que chegou. */
    text: z.string().nullable(),
  }),
  initialSettings: { time: "now", text: null },
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: ({ text }) => text?.trim() === "",
  needs: ({ text }) => (text === null ? [FIELDS.title] : []),
  async run({ settings, input, stepId, tools }) {
    const text = settings.text?.trim() ?? textOf(input, FIELDS.title);
    if (text === null || text === "") return failed("missing-title");
    const at = momentOf(settings.time, tools.now(), tools.timeZone);
    const wasAccepted = await tools.notices.send({ id: stepId, text, at });
    return wasAccepted ? finished(input) : failed("notices-not-allowed");
  },
});
