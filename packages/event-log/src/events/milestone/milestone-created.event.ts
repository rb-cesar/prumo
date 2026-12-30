import { defineEvent } from "../../factory/define-event.ts";
import { titled } from "../fields.ts";

export const milestoneCreated = defineEvent({
  type: "milestone.created",
  subject: "milestone",
  data: titled,
  describe: ({ title }) => `criou o milestone ${title}`,
});
