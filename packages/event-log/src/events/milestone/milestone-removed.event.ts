import { defineEvent } from "../../factory/define-event.ts";
import { titled } from "../fields.ts";

export const milestoneRemoved = defineEvent({
  type: "milestone.removed",
  subject: "milestone",
  data: titled,
  describe: ({ title }) => `excluiu o milestone ${title}`,
});
