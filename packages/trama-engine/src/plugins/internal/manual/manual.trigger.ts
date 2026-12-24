import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { dayOf, timeOf } from "../../../model/moments.ts";

/** Trigger: só começa quando a pessoa manda rodar. */
export const manualTrigger = defineInput({
  type: "manual-trigger",
  family: "input",
  settings: z.object({}),
  initialSettings: {},
  sample: { data: "2026-12-22", hora: "08:00" },
  bringsTask: false,
  startsNow: (_settings, now, timeZone) => ({
    data: dayOf(now, timeZone),
    hora: timeOf(now, timeZone),
  }),
  start: () => null,
});
