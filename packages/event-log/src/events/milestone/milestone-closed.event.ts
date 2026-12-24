import { defineEvent } from "../../factory/define-event.ts";
import { titled } from "../fields.ts";

export const milestoneClosed = defineEvent({
  type: "milestone.closed",
  subject: "milestone",
  data: titled,
  describe: ({ title }) => `concluiu o milestone ${title}`,
});
