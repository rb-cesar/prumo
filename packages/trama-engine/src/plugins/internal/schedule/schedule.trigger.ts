import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { dailyStart, dayOf, timeOf, weekdayOf } from "../../../model/moments.ts";

/** Trigger: todo dia, num horário. */
export const scheduleTrigger = defineInput({
  type: "schedule-trigger",
  family: "input",
  settings: z.object({
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid-time"),
    /** 0 é domingo; vazio é todo dia. */
    weekdays: z.array(z.number().int().min(0).max(6)).optional(),
  }),
  initialSettings: { time: "08:00" },
  sample: { data: "2026-12-22", hora: "08:00" },
  bringsTask: false,
  startsNow: (_settings, now, timeZone) => ({
    data: dayOf(now, timeZone),
    hora: timeOf(now, timeZone),
  }),
  start(signal, { time, weekdays = [] }, activeSince) {
    if (signal.kind !== "tick") return null;
    const isToday = weekdays.includes(weekdayOf(signal.now, signal.timeZone));
    if (weekdays.length > 0 && !isToday) return null;
    return dailyStart(signal.now, time, activeSince, signal.timeZone);
  },
});
