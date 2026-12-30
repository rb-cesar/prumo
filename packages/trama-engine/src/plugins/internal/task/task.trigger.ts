import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { flowDataSchema, SAMPLE_TASK } from "../../../model/data.ts";
import { dayOf, momentAt } from "../../../model/moments.ts";

const taskEventSchema = z.enum([
  "completed",
  "reopened",
  "due-changed",
  "amount-changed",
  "due-soon",
]);
export type TaskTriggerEvent = z.output<typeof taskEventSchema>;

/** A mudança da tarefa que cada escolha espera. "Prazo chegando" vem do relógio, não de uma mudança. */
const CHANGE_BY_EVENT = {
  completed: "closed",
  reopened: "reopened",
  "due-changed": "due-changed",
  "amount-changed": "amount-changed",
} as const;

const MORNING_HOUR = 8;

/** `AAAA-MM-DD` a tantos dias antes do prazo, às 8h. */
function warningMoment(dueDate: string, daysBefore: number, timeZone: string | undefined): Date {
  const noon = new Date(`${dueDate}T12:00:00Z`);
  return momentAt(noon, -daysBefore, MORNING_HOUR, 0, timeZone);
}

/** Trigger: algo acontece com uma tarefa escolhida. */
export const taskTrigger = defineInput({
  type: "task-trigger",
  family: "input",
  settings: z.object({
    /** `null` enquanto a pessoa não escolheu. */
    taskId: z.string().nullable(),
    event: taskEventSchema.nullable(),
    /** Só conta em "prazo chegando": 0 é no próprio dia. */
    daysBefore: z.union([z.literal(0), z.literal(1), z.literal(3), z.literal(7)]),
    /** Os dados que o editor mostra no lugar dos de verdade. */
    example: flowDataSchema.nullable().optional(),
  }),
  initialSettings: { taskId: null, event: null, daysBefore: 1 },
  actions: [
    {
      operation: "start",
      title: "Quando uma tarefa mudar",
      purpose: "Uma tarefa escolhida é concluída, muda ou está para vencer.",
      params: [
        { name: "taskId", label: "Tarefa", kind: "task-id", required: true },
        {
          name: "event",
          label: "Quando",
          kind: "choice",
          required: true,
          options: {
            completed: "For concluída",
            reopened: "For reaberta",
            "due-changed": "Mudar o prazo",
            "amount-changed": "Mudar o valor",
            "due-soon": "O prazo estiver chegando",
          },
        },
        {
          name: "daysBefore",
          label: "Quantos dias antes",
          kind: "choice",
          options: { "0": "No dia", "1": "1 dia", "3": "3 dias", "7": "7 dias" },
          isNumeric: true,
          when: ({ event }) => event === "due-soon",
        },
      ],
    },
  ],
  sample: SAMPLE_TASK,
  sampleFrom: ({ example }) => example,
  bringsTask: true,
  isIncomplete: ({ taskId, event }) => taskId === null || event === null,
  start(signal, { taskId, event, daysBefore }, activeSince) {
    if (taskId === null || event === null) return null;
    if (event === "due-soon") {
      if (signal.kind !== "task-due" || signal.task.id !== taskId) return null;
      const moment = warningMoment(signal.dueDate, daysBefore, signal.timeZone);
      if (signal.now < moment || moment <= activeSince) return null;
      // Passado o prazo, não é mais "chegando".
      if (dayOf(signal.now, signal.timeZone) > signal.dueDate) return null;
      return { key: `${signal.dueDate}:${daysBefore}`, taskId, data: signal.task.data };
    }
    if (signal.kind !== "task" || signal.task.id !== taskId) return null;
    if (signal.change !== CHANGE_BY_EVENT[event]) return null;
    return { key: signal.key, taskId, data: signal.task.data };
  },
});
