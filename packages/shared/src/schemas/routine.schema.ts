import { z } from "zod";

const clockSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid-time");

export const DEFAULT_ROUTINE_WINDOW = { from: "07:00", to: "22:00" };

const windowShape = z.object({ from: clockSchema, to: clockSchema });

/** A rotina roda de hora em hora, de `from` até `to`, no mesmo dia. */
export const routineWindowSchema = windowShape.refine(({ from, to }) => from <= to, {
  message: "routine-window-backwards",
  path: ["to"],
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

export const routineResponseSchema = windowShape.extend({
  lastReport: routineReportSchema.nullable(),
});

export type RoutineWindow = z.output<typeof routineWindowSchema>;
export type RoutineItemName = z.output<typeof routineItemSchema>;
export type RoutineReport = z.output<typeof routineReportSchema>;
export type RoutineResponse = z.input<typeof routineResponseSchema>;
