import { z } from "zod";
import { defineOutput, failed, finished } from "../../kernel/block.ts";
import { FIELDS, type FlowData, missingFields, textOf } from "../../model/data.ts";
import { dayOf, momentAt } from "../../model/moments.ts";

const dueDateChangeSchema = z.enum(["tomorrow", "in-one-week", "received"]);
export type DueDateChange = z.output<typeof dueDateChangeSchema>;

const DAYS_AHEAD = { tomorrow: 1, "in-one-week": 7 } as const;

function newDueDate(
  change: DueDateChange,
  input: FlowData,
  now: Date,
  timeZone: string | undefined,
): string | null {
  if (change !== "received")
    return dayOf(momentAt(now, DAYS_AHEAD[change], 0, 0, timeZone), timeZone);
  return missingFields(input, [FIELDS.dueDate]).length > 0 ? null : textOf(input, FIELDS.dueDate);
}

/** Saída: muda o prazo da tarefa que começou o fluxo. */
export const changeDueDateBlock = defineOutput({
  type: "change-due-date",
  family: "output",
  settings: z.object({ change: dueDateChangeSchema }),
  initialSettings: { change: "tomorrow" },
  needsTask: true,
  touchesMoney: () => false,
  isMissingText: () => false,
  needs: ({ change }) => (change === "received" ? [FIELDS.dueDate] : []),
  async run({ settings, input, taskId, tools }) {
    if (taskId === null) return failed("task-not-found");
    const dueDate = newDueDate(settings.change, input, tools.now(), tools.timeZone);
    if (dueDate === null) return failed("missing-due-date");
    const wasChanged = await tools.tasks.changeDueDate(taskId, dueDate);
    return wasChanged
      ? finished({ ...input, [FIELDS.dueDate.name]: dueDate })
      : failed("task-not-found");
  },
});
