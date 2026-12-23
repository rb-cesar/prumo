import { defineEvent } from "../../factory/define-event.ts";
import { titled } from "../fields.ts";

export const taskCreated = defineEvent({
  type: "task.created",
  subject: "task",
  data: titled,
  describe: ({ title }) => `criou a tarefa ${title}`,
});
