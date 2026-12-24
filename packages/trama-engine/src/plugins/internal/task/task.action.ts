import { z } from "zod";
import { type BlockResult, defineOutput, failed, finished } from "../../../kernel/block.ts";
import { FIELDS, type FlowData, fits, textOf } from "../../../model/data.ts";
import { moneyOf } from "../../../model/money.ts";
import {
  fieldNeededBy,
  fieldsNeededByText,
  isBlank,
  isEmptyText,
  resolveText,
  resolveValue,
  textSourceSchema,
  valueSourceSchema,
} from "../../../model/value-source.ts";
import type { FlowTools } from "../../../ports/flow-tools.ts";

const operationSchema = z.enum(["create", "complete", "change-due-date", "change-amount"]);
export type TaskOperation = z.output<typeof operationSchema>;

/** O tipo do campo novo que cada operação pede; concluir não pede nenhum. */
export const VALUE_KIND_BY_OPERATION = {
  create: null,
  complete: null,
  "change-due-date": "date",
  "change-amount": "number",
} as const;

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  operation: operationSchema.nullable(),
  target: z.discriminatedUnion("from", [
    /** A tarefa que chegou pelo fluxo. */
    z.object({ from: z.literal("flow") }),
    z.object({ from: z.literal("task"), taskId: z.string().nullable() }),
  ]),
  /** O prazo novo (`AAAA-MM-DD`) ou o valor novo (em reais). */
  value: valueSourceSchema.nullable(),
  /* Só ao criar. Têm padrão porque os fluxos salvos antes não os trazem. */
  title: textSourceSchema.nullable().default(null),
  /** `null` é sem prazo. */
  dueDate: valueSourceSchema.nullable().default(null),
  /** Em reais; `null` é sem valor. */
  amount: valueSourceSchema.nullable().default(null),
  /** Só conta quando há valor. */
  direction: z.enum(["expense", "income"]).default("expense"),
  /** `null` é fora de qualquer milestone. */
  milestoneId: z.string().nullable().default(null),
});
export type TaskActionSettings = z.output<typeof settingsSchema>;

async function create(
  { title: titleSource, dueDate, amount, direction, milestoneId }: TaskActionSettings,
  stepId: string,
  input: FlowData,
  tasks: FlowTools["tasks"],
): Promise<BlockResult> {
  const title = resolveText(titleSource, input)?.trim() ?? "";
  if (title === "") return failed("missing-title");
  const money = moneyOf(resolveValue(amount, input), direction);
  const due = resolveValue(dueDate, input);
  if (money === "invalid" || (due !== null && !fits(due, "date"))) return failed("invalid-data");
  await tasks.create({
    id: stepId,
    title,
    milestoneId,
    dueDate: due as string | null,
    money,
    eventId: textOf(input, FIELDS.eventId),
  });
  return finished({ ...input, [FIELDS.title.name]: title });
}

async function act(
  { operation, value }: TaskActionSettings,
  taskId: string,
  input: FlowData,
  tasks: FlowTools["tasks"],
): Promise<BlockResult> {
  if (operation === "complete") {
    return (await tasks.complete(taskId))
      ? finished({ ...input, [FIELDS.situation.name]: "concluída" })
      : failed("task-not-found");
  }
  const received = resolveValue(value, input);
  if (operation === "change-due-date") {
    if (!fits(received, "date")) return failed("missing-due-date");
    return (await tasks.changeDueDate(taskId, received as string))
      ? finished({ ...input, [FIELDS.dueDate.name]: received })
      : failed("task-not-found");
  }
  const amountInCents = fits(received, "number") ? Math.round((received as number) * 100) : 0;
  if (!Number.isSafeInteger(amountInCents) || amountInCents <= 0) return failed("invalid-data");
  const outcome = await tasks.changeAmount(taskId, amountInCents);
  if (outcome === "done") return finished({ ...input, [FIELDS.amount.name]: amountInCents / 100 });
  return failed(outcome === "no-money" ? "task-without-money" : "task-not-found");
}

const isMissing = ({ operation, target, value, title, dueDate, amount }: TaskActionSettings) => {
  if (operation === null) return true;
  if (operation === "create") return isEmptyText(title) || [dueDate, amount].some(isBlank);
  if (target.from === "task" && target.taskId === null) return true;
  return operation !== "complete" && (value === null || isBlank(value));
};

function neededFields({ operation, value, title, dueDate, amount }: TaskActionSettings) {
  if (operation === "create") {
    return [
      ...fieldsNeededByText(title),
      ...fieldNeededBy(dueDate, "date"),
      ...fieldNeededBy(amount, "number"),
    ];
  }
  const kind = operation === null ? null : VALUE_KIND_BY_OPERATION[operation];
  return kind === null ? [] : fieldNeededBy(value, kind);
}

/** Action: cria uma tarefa, ou conclui, muda o prazo ou o valor de uma. */
export const taskAction = defineOutput({
  type: "task-action",
  family: "output",
  settings: settingsSchema,
  initialSettings: {
    operation: null,
    target: { from: "flow" },
    value: null,
    title: null,
    dueDate: null,
    amount: null,
    direction: "expense",
    milestoneId: null,
  },
  initialAsksFirst: true,
  needsTask: ({ operation, target }) => operation !== "create" && target.from === "flow",
  touchesMoney: ({ operation, amount }) =>
    operation === "change-amount" || (operation === "create" && amount !== null),
  isMissingText: isMissing,
  needs: neededFields,
  async run({ settings, input, stepId, taskId, tools }) {
    if (settings.operation === "create") return create(settings, stepId, input, tools.tasks);
    const { target } = settings;
    const targetId = target.from === "flow" ? taskId : target.taskId;
    if (targetId === null) return failed("task-not-found");
    return act(settings, targetId, input, tools.tasks);
  },
});
