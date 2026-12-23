import { z } from "zod";
import { defineOutput, failed, finished } from "../../kernel/block.ts";
import { FIELDS, type FlowData, missingFields, textOf } from "../../model/data.ts";
import { dayOf, momentAt } from "../../model/moments.ts";

const DAYS_AHEAD = { tomorrow: 1, "in-one-week": 7 } as const;

function newDate(
  change: "tomorrow" | "in-one-week" | "received",
  input: FlowData,
  now: Date,
  timeZone: string | undefined,
): string | null {
  if (change !== "received") {
    return dayOf(momentAt(now, DAYS_AHEAD[change], 0, 0, timeZone), timeZone);
  }
  return missingFields(input, [FIELDS.dueDate]).length > 0 ? null : textOf(input, FIELDS.dueDate);
}

/** Saída: remarca o evento que começou o fluxo, ou o ligado à tarefa que o começou. */
export const moveEventBlock = defineOutput({
  type: "move-event",
  family: "output",
  settings: z.object({ change: z.enum(["tomorrow", "in-one-week", "received"]) }),
  initialSettings: { change: "tomorrow" },
  needsTask: false,
  touchesMoney: () => false,
  isMissingText: () => false,
  needs: ({ change }) => (change === "received" ? [FIELDS.dueDate] : []),
  async run({ settings, input, taskId, tools }) {
    const date = newDate(settings.change, input, tools.now(), tools.timeZone);
    if (date === null) return failed("missing-due-date");
    const outcome = await tools.calendar.move({
      eventId: textOf(input, FIELDS.eventId),
      taskId,
      date,
      time: settings.change === "received" ? textOf(input, FIELDS.time) : null,
    });
    if (outcome === "done") return finished({ ...input, [FIELDS.dueDate.name]: date });
    return failed(outcome === "not-connected" ? "calendar-not-connected" : "event-not-found");
  },
});
