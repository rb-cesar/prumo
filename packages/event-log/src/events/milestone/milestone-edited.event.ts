import { defineEvent } from "../../factory/define-event.ts";
import { edited } from "../fields.ts";

export const milestoneEdited = defineEvent({
  type: "milestone.edited",
  subject: "milestone",
  data: edited,
  describe: ({ title }) => `editou o milestone ${title}`,
});
