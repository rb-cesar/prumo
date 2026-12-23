import { z } from "zod";
import { defineOutput, failed, finished } from "../../kernel/block.ts";
import { FIELDS, type FlowData, textOf } from "../../model/data.ts";
import type { NewFlowTask } from "../../ports/task-actions.ts";

const DIRECTION_BY_NAME = { despesa: "expense", receita: "income" } as const;

/** O dinheiro que chegou; `null` se não veio valor, `"invalid"` se veio e não dá para usar. */
function moneyOf(data: FlowData): NewFlowTask["money"] | "invalid" {
  const amount = data[FIELDS.amount.name] ?? null;
  if (amount === null) return null;
  const direction = textOf(data, FIELDS.direction);
  if (typeof amount !== "number" || (direction !== "despesa" && direction !== "receita")) {
    return "invalid";
  }
  const amountInCents = Math.round(amount * 100);
  return Number.isSafeInteger(amountInCents) && amountInCents > 0
    ? { amountInCents, direction: DIRECTION_BY_NAME[direction] }
    : "invalid";
}

/** Saída: cria uma tarefa, aberta ou já concluída, com ou sem valor. */
export const createTaskBlock = defineOutput({
  type: "create-task",
  family: "output",
  settings: z.object({
    milestoneId: z.string().nullable(),
    /** `null` usa o título que chegou. */
    title: z.string().nullable(),
    /** Se leva o valor e o tipo que chegaram. */
    hasReceivedMoney: z.boolean(),
    isBornClosed: z.boolean(),
  }),
  initialSettings: {
    milestoneId: null,
    title: null,
    hasReceivedMoney: false,
    isBornClosed: false,
  },
  needsTask: false,
  touchesMoney: ({ hasReceivedMoney }) => hasReceivedMoney,
  isMissingText: ({ title }) => title?.trim() === "",
  needs: ({ title, hasReceivedMoney }) => [
    ...(title === null ? [FIELDS.title] : []),
    ...(hasReceivedMoney ? [FIELDS.amount, FIELDS.direction] : []),
  ],
  async run({ settings, input, stepId, tools }) {
    const title = settings.title?.trim() ?? textOf(input, FIELDS.title);
    if (title === null || title === "") return failed("missing-title");
    const money = settings.hasReceivedMoney ? moneyOf(input) : null;
    if (money === "invalid") return failed("invalid-data");
    await tools.tasks.create({
      id: stepId,
      title,
      milestoneId: settings.milestoneId,
      money,
      isBornClosed: settings.isBornClosed,
    });
    return finished({ ...input, [FIELDS.title.name]: title });
  },
});
