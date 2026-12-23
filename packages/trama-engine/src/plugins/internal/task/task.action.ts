import { z } from "zod";
import { type BlockResult, defineOutput, failed, finished } from "../../../kernel/block.ts";
import { FIELDS, type FlowData, fits } from "../../../model/data.ts";
import type { FlowTools } from "../../../ports/flow-tools.ts";

const operationSchema = z.enum(["complete", "change-due-date", "change-amount"]);
export type TaskOperation = z.output<typeof operationSchema>;

/** De onde vem o valor de um campo: do que chegou do Node anterior, ou escrito aqui. */
const sourceSchema = z.discriminatedUnion("from", [
  z.object({ from: z.literal("field"), name: z.string() }),
  z.object({ from: z.literal("fixed"), value: z.union([z.string(), z.number()]) }),
]);
export type ValueSource = z.output<typeof sourceSchema>;

/** O tipo do campo novo que cada operação pede; concluir não pede nenhum. */
export const VALUE_KIND_BY_OPERATION = {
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
  value: sourceSchema.nullable(),
});
export type TaskActionSettings = z.output<typeof settingsSchema>;

const resolveValue = (source: ValueSource, input: FlowData) =>
  source.from === "fixed" ? source.value : (input[source.name] ?? null);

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
  const received = value === null ? null : resolveValue(value, input);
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

/** Action: conclui uma tarefa, ou muda o prazo ou o valor dela. */
export const taskAction = defineOutput({
  type: "task-action",
  family: "output",
  settings: settingsSchema,
  initialSettings: { operation: null, target: { from: "flow" }, value: null },
  initialAsksFirst: true,
  needsTask: ({ target }) => target.from === "flow",
  touchesMoney: ({ operation }) => operation === "change-amount",
  isMissingText: ({ operation, target, value }) =>
    operation === null ||
    (target.from === "task" && target.taskId === null) ||
    (operation !== "complete" &&
      (value === null || (value.from === "fixed" && value.value === ""))),
  needs({ operation, value }) {
    const kind = operation === null ? null : VALUE_KIND_BY_OPERATION[operation];
    return kind === null || value?.from !== "field" ? [] : [{ name: value.name, kind }];
  },
  async run({ settings, input, taskId, tools }) {
    const { target } = settings;
    const targetId = target.from === "flow" ? taskId : target.taskId;
    if (targetId === null) return failed("task-not-found");
    return act(settings, targetId, input, tools.tasks);
  },
});
