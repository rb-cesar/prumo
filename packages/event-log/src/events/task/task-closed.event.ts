import { defineEvent } from "../../factory/define-event.ts";
import { titled } from "../fields.ts";

export const taskClosed = defineEvent({
  type: "task.closed",
  subject: "task",
  data: titled,
  describe: ({ title }) => `concluiu a tarefa ${title}`,
});
