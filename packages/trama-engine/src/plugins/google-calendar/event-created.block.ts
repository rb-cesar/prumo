import { z } from "zod";
import { defineInput } from "../../kernel/block.ts";
import { SAMPLE_EVENT } from "../../model/data.ts";

/** Entrada: um evento novo na agenda. */
export const eventCreatedBlock = defineInput({
  type: "event-created",
  family: "input",
  settings: z.object({}),
  initialSettings: {},
  sample: SAMPLE_EVENT,
  bringsTask: false,
  start(signal, _settings, activeSince) {
    if (signal.kind !== "calendar" || signal.change !== "created") return null;
    if (signal.changedAt <= activeSince) return null;
    return { key: signal.key, taskId: signal.event.taskId, data: signal.event.data };
  },
});
