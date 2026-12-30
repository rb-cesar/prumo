import { defineEvent } from "../../factory/define-event.ts";
import { titled } from "../fields.ts";

export const taskReopened = defineEvent({
  type: "task.reopened",
  subject: "task",
  data: titled,
  describe: ({ title }) => `reabriu a tarefa ${title}`,
});
