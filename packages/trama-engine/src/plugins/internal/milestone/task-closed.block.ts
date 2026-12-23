import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { SAMPLE_TASK } from "../../../model/data.ts";

/** Entrada: uma tarefa fechada, de um milestone ou de qualquer um. */
export const taskClosedBlock = defineInput({
  type: "task-closed",
  family: "input",
  /** `null` é qualquer milestone, e também as tarefas sem milestone. */
  settings: z.object({ milestoneId: z.string().nullable() }),
  initialSettings: { milestoneId: null },
  sample: SAMPLE_TASK,
  bringsTask: true,
  start(signal, { milestoneId }) {
    if (signal.kind !== "task" || signal.change !== "closed") return null;
    if (milestoneId !== null && signal.task.milestoneId !== milestoneId) return null;
    return { key: signal.key, taskId: signal.task.id, data: signal.task.data };
  },
});
