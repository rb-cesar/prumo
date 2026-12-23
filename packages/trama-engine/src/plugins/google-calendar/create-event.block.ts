import { z } from "zod";
import { defineOutput, failed, finished } from "../../kernel/block.ts";
import { FIELDS, missingFields, textOf } from "../../model/data.ts";

/** Saída: marca um evento no dia do prazo que chegou, com a hora, se veio uma. */
export const createEventBlock = defineOutput({
  type: "create-event",
  family: "output",
  settings: z.object({
    /** `null` usa o título que chegou. */
    title: z.string().nullable(),
    durationInMinutes: z.union([z.literal(30), z.literal(60), z.literal(120)]),
  }),
  initialSettings: { title: null, durationInMinutes: 60 },
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: ({ title }) => title?.trim() === "",
  needs: ({ title }) => [...(title === null ? [FIELDS.title] : []), FIELDS.dueDate],
  async run({ settings, input, stepId, taskId, tools }) {
    const title = settings.title?.trim() ?? textOf(input, FIELDS.title);
    if (title === null || title === "") return failed("missing-title");
    if (missingFields(input, [FIELDS.dueDate]).length > 0) return failed("missing-due-date");
    const outcome = await tools.calendar.create({
      id: stepId,
      title,
      date: textOf(input, FIELDS.dueDate) as string,
      time: textOf(input, FIELDS.time),
      durationInMinutes: settings.durationInMinutes,
      taskId,
    });
    if (outcome === "done") return finished({ ...input, [FIELDS.title.name]: title });
    return failed(outcome === "not-connected" ? "calendar-not-connected" : "event-not-found");
  },
});
