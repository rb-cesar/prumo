import { z } from "zod";
import { defineEvent } from "../../factory/define-event.ts";
import { dueSchema } from "../fields.ts";

export const taskDueDateChanged = defineEvent({
  type: "task.due-date-changed",
  subject: "task",
  data: z.object({ title: z.string(), before: dueSchema, after: dueSchema }),
  describe: ({ title, after }) => {
    if (after.date === null) return `tirou o prazo de ${title}`;
    const [year, month, day] = after.date.split("-");
    const time = after.time === null ? "" : ` às ${after.time}`;
    return `mudou o prazo de ${title} para ${day}/${month}/${year}${time}`;
  },
});
