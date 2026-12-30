import { z } from "zod";

const clockSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid-time");

/** Uma ou duas vezes por dia, `HH:MM`, em ordem. */
export const routineTimesSchema = z.object({
  times: z
    .array(clockSchema)
    .min(1, "routine-needs-time")
    .max(2, "routine-too-often")
    .transform((times) => [...new Set(times)].sort()),
});

export const routineItemSchema = z.enum(["agenda", "automations", "emails", "tasks"]);

/** O que uma rodada achou. É dele que sai o aviso no chat. */
export const routineReportSchema = z.object({
  ranAt: z.iso.datetime(),
  /** `null`: nada chegou, ou o Gmail não está conectado. */
  emails: z.object({ count: z.number(), summary: z.string() }).nullable(),
  /** As tarefas que mudaram por uma mudança feita direto na agenda. */
  changedTaskIds: z.array(z.string()),
  /** As abertas com prazo hoje ou vencido. */
  dueTaskIds: z.array(z.string()),
  /** O que não deu certo e volta na próxima rodada. */
  failed: z.array(routineItemSchema),
});

export const routineResponseSchema = routineTimesSchema.extend({
  lastReport: routineReportSchema.nullable(),
});

export type RoutineTimes = z.output<typeof routineTimesSchema>;
export type RoutineItemName = z.output<typeof routineItemSchema>;
export type RoutineReport = z.output<typeof routineReportSchema>;
export type RoutineResponse = z.input<typeof routineResponseSchema>;
