import { defineEvent } from "../../factory/define-event.ts";
import { edited } from "../fields.ts";

export const taskEdited = defineEvent({
  type: "task.edited",
  subject: "task",
  data: edited,
  describe: ({ title }) => `editou a tarefa ${title}`,
});
