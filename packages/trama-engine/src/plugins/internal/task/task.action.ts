import { z } from "zod";
import {
  type BlockResult,
  type DeliveredField,
  defineOutput,
  failed,
  finished,
} from "../../../kernel/block.ts";
import { FIELDS, type FlowData, fits, textOf } from "../../../model/data.ts";
import { actOnEach, eachModeSchema, itemsOf } from "../../../model/each.ts";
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
import type { NewFlowTask } from "../../../ports/task-actions.ts";

const operationSchema = z.enum([
  "create",
  "create-each",
  "complete",
  "change-due-date",
  "change-amount",
]);
export type TaskOperation = z.output<typeof operationSchema>;

/** O tipo do campo novo que cada operação pede; concluir não pede nenhum. */
export const VALUE_KIND_BY_OPERATION = {
  create: null,
  "create-each": null,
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
  /* Só em "uma para cada item": os campos acima passam a ler as colunas do item. */
  list: z.string().nullable().default(null),
  mode: eachModeSchema.default("once"),
});
export type TaskActionSettings = z.output<typeof settingsSchema>;

/** Os tetos de uma lista: um engano não pode encher o Prumo de tarefas. */
const MAX_TASKS = 200;

/** A tarefa que estes dados descrevem; o motivo, se não dá para criar. */
function newTaskFrom(
  { title: titleSource, dueDate, amount, direction, milestoneId }: TaskActionSettings,
  id: string,
  data: FlowData,
): NewFlowTask | "missing-title" | "invalid-data" {
  const title = resolveText(titleSource, data)?.trim() ?? "";
  if (title === "") return "missing-title";
  const money = moneyOf(resolveValue(amount, data), direction);
  const due = resolveValue(dueDate, data);
  if (money === "invalid" || (due !== null && !fits(due, "date"))) return "invalid-data";
  const eventId = textOf(data, FIELDS.eventId);
  return { id, title, milestoneId, dueDate: due as string | null, money, eventId };
}

async function create(
  settings: TaskActionSettings,
  stepId: string,
  input: FlowData,
  tasks: FlowTools["tasks"],
): Promise<BlockResult> {
  const task = newTaskFrom(settings, stepId, input);
  if (typeof task === "string") return failed(task);
  await tasks.create(task);
  return finished({ ...input, [FIELDS.title.name]: task.title });
}

const REASONS = { "missing-title": "sem título", "invalid-data": "prazo ou valor não serve" };

async function createEach(
  settings: TaskActionSettings,
  stepId: string,
  input: FlowData,
  tasks: FlowTools["tasks"],
): Promise<BlockResult> {
  const items = itemsOf(input, settings.list, MAX_TASKS);
  if (typeof items === "string") return failed("invalid-data", items);
  const done = finished({ ...input, tarefas_criadas: items.length });
  const taskOf = (item: FlowData, index: number) =>
    newTaskFrom(settings, `${stepId}:${index}`, item);
  if (settings.mode === "each") {
    const report = await actOnEach(items, async (item, index) => {
      const task = taskOf(item, index);
      if (typeof task === "string") return REASONS[task];
      await tasks.create(task);
      return null;
    });
    return report === null ? done : failed("invalid-data", report);
  }
  // De uma vez: um item ruim e nenhuma é criada.
  const ready: NewFlowTask[] = [];
  for (const [index, item] of items.entries()) {
    const task = taskOf(item, index);
    if (typeof task === "string") {
      return failed("invalid-data", `Item ${index + 1}: ${REASONS[task]}. Nada foi criado.`);
    }
    ready.push(task);
  }
  if (ready.length > 0) await tasks.createMany(ready);
  return done;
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

const isMissing = (settings: TaskActionSettings) => {
  const { operation, target, value, title, dueDate, amount, list } = settings;
  if (operation === null) return true;
  if (operation === "create-each") {
    return list === null || isEmptyText(title) || [dueDate, amount].some(isBlank);
  }
  if (operation === "create") return isEmptyText(title) || [dueDate, amount].some(isBlank);
  if (target.from === "task" && target.taskId === null) return true;
  return operation !== "complete" && (value === null || isBlank(value));
};

function neededFields({ operation, value, title, dueDate, amount, list }: TaskActionSettings) {
  // Os outros campos saem de cada item da lista, e não do que chega.
  if (operation === "create-each") {
    return list === null ? [] : [{ name: list, kind: "list" as const }];
  }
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

/** O que cada operação devolve ao fluxo. */
function delivers({ operation }: TaskActionSettings): DeliveredField[] {
  if (operation === null) return [];
  const field = {
    create: FIELDS.title,
    "create-each": { name: "tarefas_criadas", kind: "number" as const },
    complete: FIELDS.situation,
    "change-due-date": FIELDS.dueDate,
    "change-amount": FIELDS.amount,
  }[operation];
  return [{ ...field, example: null }];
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
    list: null,
    mode: "once",
  },
  initialAsksFirst: true,
  delivers,
  needsTask: ({ operation, target }) =>
    operation !== "create" && operation !== "create-each" && target.from === "flow",
  touchesMoney: ({ operation, amount }) =>
    operation === "change-amount" ||
    ((operation === "create" || operation === "create-each") && amount !== null),
  isMissingText: isMissing,
  needs: neededFields,
  async run({ settings, input, stepId, taskId, tools }) {
    if (settings.operation === "create") return create(settings, stepId, input, tools.tasks);
    if (settings.operation === "create-each") {
      return createEach(settings, stepId, input, tools.tasks);
    }
    const { target } = settings;
    const targetId = target.from === "flow" ? taskId : target.taskId;
    if (targetId === null) return failed("task-not-found");
    return act(settings, targetId, input, tools.tasks);
  },
});
