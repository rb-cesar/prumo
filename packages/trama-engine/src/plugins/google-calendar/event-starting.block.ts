import { z } from "zod";
import { defineInput } from "../../kernel/block.ts";
import { SAMPLE_EVENT } from "../../model/data.ts";

/** Entrada: um evento com hora marcada que está para começar. */
export const eventStartingBlock = defineInput({
  type: "event-starting",
  family: "input",
  settings: z.object({ minutesBefore: z.union([z.literal(10), z.literal(30), z.literal(60)]) }),
  initialSettings: { minutesBefore: 30 },
  sample: SAMPLE_EVENT,
  bringsTask: false,
  /** O que já estava para começar quando o fluxo foi ligado também vale. */
  start(signal, { minutesBefore }) {
    if (signal.kind !== "calendar-upcoming") return null;
    const millisecondsLeft = signal.startsAt.getTime() - signal.now.getTime();
    if (millisecondsLeft <= 0 || millisecondsLeft > minutesBefore * 60_000) return null;
    return { key: signal.key, taskId: signal.event.taskId, data: signal.event.data };
  },
});
