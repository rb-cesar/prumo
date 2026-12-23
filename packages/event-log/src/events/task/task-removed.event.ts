import { defineEvent } from "../../factory/define-event.ts";
import { titled } from "../fields.ts";

export const taskRemoved = defineEvent({
  type: "task.removed",
  subject: "task",
  data: titled,
  describe: ({ title }) => `excluiu a tarefa ${title}`,
});
