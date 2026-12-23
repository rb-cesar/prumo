import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { dayOf, momentAt } from "../../../model/moments.ts";

/** Trigger: todo dia, num horário. */
export const scheduleTrigger = defineInput({
  type: "schedule-trigger",
  family: "input",
  settings: z.object({ time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid-time") }),
  initialSettings: { time: "08:00" },
  sample: { data: "2026-12-22", hora: "08:00" },
  bringsTask: false,
  /** Vale uma vez por dia, e só para o horário que chegou depois de o fluxo ser ligado. */
  start(signal, { time }, activeSince) {
    if (signal.kind !== "tick") return null;
    const [hour = 0, minute = 0] = time.split(":").map(Number);
    const moment = momentAt(signal.now, 0, hour, minute, signal.timeZone);
    if (signal.now < moment || moment <= activeSince) return null;
    const day = dayOf(moment, signal.timeZone);
    return { key: day, taskId: null, data: { data: day, hora: time } };
  },
});
