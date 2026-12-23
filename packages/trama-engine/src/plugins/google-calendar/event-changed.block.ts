import { z } from "zod";
import { defineInput } from "../../kernel/block.ts";
import { SAMPLE_EVENT } from "../../model/data.ts";

/** Entrada: um evento remarcado, editado ou cancelado. */
export const eventChangedBlock = defineInput({
  type: "event-changed",
  family: "input",
  /** `linked` é só o evento ligado a uma tarefa do Prumo. */
  settings: z.object({ which: z.enum(["linked", "any"]) }),
  initialSettings: { which: "linked" },
  sample: SAMPLE_EVENT,
  /** Pode trazer: é a tarefa ligada ao evento. */
  bringsTask: true,
  start(signal, { which }, activeSince) {
    if (signal.kind !== "calendar" || signal.change === "created") return null;
    if (signal.changedAt <= activeSince) return null;
    if (which === "linked" && signal.event.taskId === null) return null;
    return { key: signal.key, taskId: signal.event.taskId, data: signal.event.data };
  },
});
