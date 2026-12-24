import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { dailyStart, dayOf, timeOf } from "../../../model/moments.ts";

/** Trigger: todo dia, num horário. */
export const scheduleTrigger = defineInput({
  type: "schedule-trigger",
  family: "input",
  settings: z.object({ time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid-time") }),
  initialSettings: { time: "08:00" },
  sample: { data: "2026-12-22", hora: "08:00" },
  bringsTask: false,
  startsNow: (_settings, now, timeZone) => ({
    data: dayOf(now, timeZone),
    hora: timeOf(now, timeZone),
  }),
  start(signal, { time }, activeSince) {
    if (signal.kind !== "tick") return null;
    return dailyStart(signal.now, time, activeSince, signal.timeZone);
  },
});
