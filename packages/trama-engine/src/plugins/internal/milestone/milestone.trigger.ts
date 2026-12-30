import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { flowDataSchema, SAMPLE_TASK } from "../../../model/data.ts";

const milestoneEventSchema = z.enum(["created", "closed"]);
export type MilestoneTriggerEvent = z.output<typeof milestoneEventSchema>;

/** Trigger: uma tarefa de um milestone escolhido é criada ou concluída. */
export const milestoneTrigger = defineInput({
  type: "milestone-trigger",
  family: "input",
  settings: z.object({
    /** `null` enquanto a pessoa não escolheu. */
    milestoneId: z.string().nullable(),
    event: milestoneEventSchema.nullable(),
    /** Os dados que o editor mostra no lugar dos de verdade. */
    example: flowDataSchema.nullable().optional(),
  }),
  initialSettings: { milestoneId: null, event: null },
  actions: [
    {
      operation: "start",
      title: "Quando um milestone andar",
      purpose: "Uma tarefa do milestone é criada ou concluída.",
      params: [
        { name: "milestoneId", label: "Milestone", kind: "milestone-id", required: true },
        {
          name: "event",
          label: "Quando",
          kind: "choice",
          required: true,
          options: { created: "Ganhar uma tarefa", closed: "Uma tarefa for concluída" },
        },
      ],
    },
  ],
  sample: SAMPLE_TASK,
  sampleFrom: ({ example }) => example,
  bringsTask: true,
  isIncomplete: ({ milestoneId, event }) => milestoneId === null || event === null,
  start(signal, { milestoneId, event }) {
    if (signal.kind !== "task" || signal.change !== event) return null;
    if (signal.task.milestoneId === null || signal.task.milestoneId !== milestoneId) return null;
    return { key: signal.key, taskId: signal.task.id, data: signal.task.data };
  },
});
