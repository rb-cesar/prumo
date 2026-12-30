import { defineEvent } from "../../factory/define-event.ts";
import { titled } from "../fields.ts";

export const milestoneReopened = defineEvent({
  type: "milestone.reopened",
  subject: "milestone",
  data: titled,
  describe: ({ title }) => `reabriu o milestone ${title}`,
});
