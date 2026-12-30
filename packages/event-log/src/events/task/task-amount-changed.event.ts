import { z } from "zod";
import { defineEvent } from "../../factory/define-event.ts";
import { moneySchema } from "../fields.ts";

export const taskAmountChanged = defineEvent({
  type: "task.amount-changed",
  subject: "task",
  data: z.object({ title: z.string(), before: moneySchema, after: moneySchema }),
  describe: ({ title, after }) => {
    if (after === null) return `tirou o valor de ${title}`;
    const amount = (after.amountInCents / 100).toFixed(2).replace(".", ",");
    return `mudou o valor de ${title} para R$ ${amount}`;
  },
});
