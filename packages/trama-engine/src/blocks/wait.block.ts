import { z } from "zod";
import { defineTreatment, finished } from "../block.ts";
import { momentAt } from "../moments.ts";

const waitDurationSchema = z.enum(["one-hour", "one-day", "until-monday"]);
export type WaitDuration = z.output<typeof waitDurationSchema>;

const HOUR_IN_MILLISECONDS = 60 * 60 * 1000;
const MORNING_HOUR = 8;

function endOf(duration: WaitDuration, now: Date): Date {
  if (duration === "one-hour") return new Date(now.getTime() + HOUR_IN_MILLISECONDS);
  if (duration === "one-day") return momentAt(now, 1, now.getHours(), now.getMinutes());
  const daysUntilMonday = (8 - now.getDay()) % 7 || 7;
  return momentAt(now, daysUntilMonday, MORNING_HOUR);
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
    return { kind: "wait", until: endOf(settings.duration, tools.now()) };
  },
});
