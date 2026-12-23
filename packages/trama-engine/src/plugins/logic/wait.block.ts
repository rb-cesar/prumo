import { z } from "zod";
import { defineTreatment, finished } from "../../kernel/block.ts";
import { momentAt, wallClockOf, weekdayOf } from "../../model/moments.ts";

const waitDurationSchema = z.enum(["one-hour", "one-day", "until-monday"]);
export type WaitDuration = z.output<typeof waitDurationSchema>;

const HOUR_IN_MILLISECONDS = 60 * 60 * 1000;
const MORNING_HOUR = 8;

function endOf(duration: WaitDuration, now: Date, timeZone: string | undefined): Date {
  if (duration === "one-hour") return new Date(now.getTime() + HOUR_IN_MILLISECONDS);
  if (duration === "one-day") {
    const { hour, minute } = wallClockOf(now, timeZone);
    return momentAt(now, 1, hour, minute, timeZone);
  }
  const daysUntilMonday = (8 - weekdayOf(now, timeZone)) % 7 || 7;
  return momentAt(now, daysUntilMonday, MORNING_HOUR, 0, timeZone);
}

/** Tratamento: segura o fluxo. "Até segunda" vai até as 8h da próxima segunda-feira. */
export const waitBlock = defineTreatment({
  type: "wait",
  family: "treatment",
  settings: z.object({ duration: waitDurationSchema }),
  initialSettings: { duration: "one-hour" },
  ports: ["out"],
  needs: () => [],
  async run({ settings, input, isResuming, tools }) {
    if (isResuming) return finished(input);
    return { kind: "wait", until: endOf(settings.duration, tools.now(), tools.timeZone) };
  },
});
