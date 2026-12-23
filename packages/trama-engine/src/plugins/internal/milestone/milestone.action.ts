import { z } from "zod";
import { defineOutput, failed, finished } from "../../../kernel/block.ts";
import { FIELDS, fits, textOf } from "../../../model/data.ts";
import {
  fieldNeededBy,
  isBlank,
  resolveValue,
  valueSourceSchema,
} from "../../../model/value-source.ts";
import type { NewFlowTask } from "../../../ports/task-actions.ts";

const directionSchema = z.enum(["expense", "income"]);

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  milestoneId: z.string().nullable(),
  title: valueSourceSchema.nullable(),
  /** `null` é sem prazo. */
  dueDate: valueSourceSchema.nullable(),
  /** Em reais; `null` é sem valor. */
  amount: valueSourceSchema.nullable(),
  /** Só conta quando há valor. */
  direction: directionSchema,
});
export type MilestoneActionSettings = z.output<typeof settingsSchema>;

/** O dinheiro da tarefa; `null` se não veio valor, `"invalid"` se veio e não dá para usar. */
function moneyOf(
  amount: unknown,
  direction: MilestoneActionSettings["direction"],
): NewFlowTask["money"] | "invalid" {
  if (amount === null) return null;
  const amountInCents = fits(amount, "number") ? Math.round((amount as number) * 100) : 0;
  return Number.isSafeInteger(amountInCents) && amountInCents > 0
    ? { amountInCents, direction }
    : "invalid";
}

/** Action: cria uma tarefa num milestone, com ou sem prazo e valor. */
export const milestoneAction = defineOutput({
  type: "milestone-action",
  family: "output",
  settings: settingsSchema,
  initialSettings: {
    milestoneId: null,
    title: null,
    dueDate: null,
    amount: null,
    direction: "expense",
  },
  needsTask: false,
  touchesMoney: ({ amount }) => amount !== null,
  isMissingText: ({ milestoneId, title, dueDate, amount }) =>
    milestoneId === null || title === null || [title, dueDate, amount].some(isBlank),
  needs: ({ title, dueDate, amount }) => [
    ...fieldNeededBy(title, "text"),
    ...fieldNeededBy(dueDate, "date"),
    ...fieldNeededBy(amount, "number"),
  ],
  async run({ settings, input, stepId, tools }) {
    const title = String(resolveValue(settings.title, input) ?? "").trim();
    if (title === "") return failed("missing-title");
    const money = moneyOf(resolveValue(settings.amount, input), settings.direction);
    const dueDate = resolveValue(settings.dueDate, input);
    if (money === "invalid" || (dueDate !== null && !fits(dueDate, "date"))) {
      return failed("invalid-data");
    }
    await tools.tasks.create({
      id: stepId,
      title,
      milestoneId: settings.milestoneId,
      dueDate: dueDate as string | null,
      money,
      eventId: textOf(input, FIELDS.eventId),
    });
    return finished({ ...input, [FIELDS.title.name]: title });
  },
});
