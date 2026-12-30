import { z } from "zod";
import {
  type BlockResult,
  type DeliveredField,
  defineOutput,
  failed,
  finished,
} from "../../../kernel/block.ts";
import type { ActionDescription } from "../../../kernel/description.ts";
import { FIELDS, type FlowData, fits, textOf } from "../../../model/data.ts";
import { actOnEach, eachModeSchema, itemsOf } from "../../../model/each.ts";
import { moneyOf } from "../../../model/money.ts";
import { perItem } from "../../../model/per-item.ts";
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
  "list",
  "change-title",
  "reopen",
  "delete",
]);
export type TaskOperation = z.output<typeof operationSchema>;

/** O tipo do campo novo que cada operação pede; concluir não pede nenhum. */
export const VALUE_KIND_BY_OPERATION = {
  create: null,
  "create-each": null,
  complete: null,
  "change-due-date": "date",
  "change-amount": "number",
  list: null,
  "change-title": null,
  reopen: null,
  delete: null,
} as const;

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  operation: operationSchema.nullable(),
  target: z.discriminatedUnion("from", [
    /** A tarefa que chegou pelo fluxo. */
    z.object({ from: z.literal("flow") }),
    z.object({ from: z.literal("task"), taskId: z.string().nullable() }),
    /** O campo que traz o id dela, como o que sai de "Buscar tarefas". */
    z.object({ from: z.literal("field"), name: z.string() }),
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
  /* Só ao mudar o título. */
  newTitle: textSourceSchema.nullable().optional(),
  /* Só ao buscar. */
  filter: z
    .object({
      situation: z.enum(["open", "closed", "all"]),
      money: z.enum(["any", "expense", "income"]),
      milestoneId: z.string().nullable(),
    })
    .optional(),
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
  settings: TaskActionSettings,
  taskId: string,
  input: FlowData,
  tasks: FlowTools["tasks"],
): Promise<BlockResult> {
  const { operation, value } = settings;
  if (operation === "complete") {
    return (await tasks.complete(taskId))
      ? finished({ ...input, [FIELDS.situation.name]: "concluída" })
      : failed("task-not-found");
  }
  if (operation === "reopen") {
    return (await tasks.reopen(taskId))
      ? finished({ ...input, [FIELDS.situation.name]: "aberta" })
      : failed("task-not-found");
  }
  if (operation === "delete") {
    await tasks.remove(taskId);
    return finished(input);
  }
  const received = resolveValue(value, input);
  if (operation === "change-title") {
    const title = resolveText(settings.newTitle ?? null, input)?.trim() ?? "";
    if (title === "") return failed("missing-title");
    return (await tasks.rename(taskId, title))
      ? finished({ ...input, [FIELDS.title.name]: title })
      : failed("task-not-found");
  }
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
  if (operation === "list") return false;
  if (target.from === "task" && target.taskId === null) return true;
  if (operation === "change-title") return isEmptyText(settings.newTitle ?? null);
  return VALUE_KIND_BY_OPERATION[operation] !== null && (value === null || isBlank(value));
};

function neededFields(settings: TaskActionSettings) {
  const { operation, value, title, dueDate, amount, list, target } = settings;
  if (operation === "list") return [];
  // Os outros campos saem de cada item da lista, e não do que chega.
  if (operation === "create-each") {
    return list === null ? [] : [{ name: list, kind: "list" as const }];
  }
  // Por item, os campos saem de cada um; o que precisa chegar é a lista.
  if (list !== null) return [{ name: list, kind: "list" as const }];
  if (operation === "create") {
    return [
      ...fieldsNeededByText(title),
      ...fieldNeededBy(dueDate, "date"),
      ...fieldNeededBy(amount, "number"),
    ];
  }
  const kind = operation === null ? null : VALUE_KIND_BY_OPERATION[operation];
  const id = target.from === "field" ? [{ name: target.name, kind: "text" as const }] : [];
  if (operation === "change-title") {
    return [...id, ...fieldsNeededByText(settings.newTitle ?? null)];
  }
  return [...id, ...(kind === null ? [] : fieldNeededBy(value, kind))];
}

/** O que cada operação devolve ao fluxo. */
function delivers({ operation, list }: TaskActionSettings): DeliveredField[] {
  if (operation === null || operation === "delete") return [];
  if (operation === "list") {
    return [
      { name: "tarefas", kind: "list", example: [] },
      { name: "total", kind: "number", example: null },
    ];
  }
  // Por item, a lista passa como chegou.
  if (list !== null && operation !== "create-each") return [];
  const field = {
    create: FIELDS.title,
    "create-each": { name: "tarefas_criadas", kind: "number" as const },
    complete: FIELDS.situation,
    "change-due-date": FIELDS.dueDate,
    "change-amount": FIELDS.amount,
    "change-title": FIELDS.title,
    reopen: FIELDS.situation,
  }[operation];
  return [{ ...field, example: null }];
}

const WHICH = { name: "target", label: "Qual tarefa", kind: "task-target" } as const;
const ON_TASK = { asksFirst: true, listKey: "list", fills: { target: "id" } } as const;
const MILESTONE = { name: "milestoneId", label: "Milestone", kind: "milestone-id" } as const;

const onTask = (operation: TaskOperation, title: string, purpose: string) => ({
  ...ON_TASK,
  operation,
  title,
  purpose,
  params: [WHICH],
});

const ACTIONS: ActionDescription[] = [
  {
    operation: "list",
    title: "Buscar tarefas",
    purpose: "Traz a lista `tarefas` (titulo, prazo, valor, situacao).",
    preset: { filter: { situation: "open", money: "any", milestoneId: null } },
    params: [
      {
        name: "filter.situation",
        label: "Quais",
        kind: "choice",
        options: { open: "Abertas", closed: "Concluídas", all: "Todas" },
      },
      {
        name: "filter.money",
        label: "Valor",
        kind: "choice",
        options: { any: "Tanto faz", expense: "A pagar", income: "A receber" },
      },
      { ...MILESTONE, name: "filter.milestoneId", noneLabel: "Qualquer" },
    ],
  },
  {
    operation: "create",
    title: "Criar tarefa",
    purpose: "Cria uma tarefa; com valor, é despesa ou receita.",
    asksFirst: true,
    listKey: "list",
    params: [
      { name: "title", label: "Nome", kind: "text", required: true, example: "Pagar {titulo}" },
      { name: "dueDate", label: "Prazo", kind: "date", example: "25/01/2027 ou {prazo}" },
      { name: "amount", label: "Valor", kind: "number", example: "45,90 ou {valor}" },
      {
        name: "direction",
        label: "Se tiver valor, é",
        kind: "choice",
        options: { expense: "A pagar", income: "A receber" },
        when: ({ amount }) => Boolean(amount),
      },
      MILESTONE,
    ],
  },
  onTask("complete", "Concluir tarefa", "Conclui; com valor, marca como paga ou recebida."),
  onTask("reopen", "Reabrir tarefa", "Volta uma tarefa concluída para aberta."),
  {
    ...onTask("change-title", "Mudar o nome da tarefa", "Troca o nome."),
    params: [
      WHICH,
      { name: "newTitle", label: "Nome novo", kind: "text", required: true, example: "{titulo}!" },
    ],
  },
  {
    ...onTask("change-due-date", "Mudar o prazo da tarefa", "Troca o prazo."),
    params: [
      WHICH,
      { name: "value", label: "Prazo novo", kind: "date", required: true, example: "25/01/2027" },
    ],
  },
  {
    ...onTask("change-amount", "Mudar o valor da tarefa", "Troca o valor em reais."),
    params: [
      WHICH,
      { name: "value", label: "Valor novo", kind: "number", required: true, example: "45,90" },
    ],
  },
  onTask("delete", "Apagar tarefa", "Apaga a tarefa de vez."),
];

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
  actions: ACTIONS,
  reads: ({ operation }) => operation === "list",
  delivers,
  needsTask: ({ operation, target }) =>
    operation !== "create" &&
    operation !== "create-each" &&
    operation !== "list" &&
    target.from === "flow",
  touchesMoney: ({ operation, amount }) =>
    operation === "change-amount" ||
    ((operation === "create" || operation === "create-each") && amount !== null),
  isMissingText: isMissing,
  needs: neededFields,
  async run(context) {
    const { settings, tools } = context;
    if (settings.operation === "list") {
      const tarefas = await tools.tasks.list(
        settings.filter ?? { situation: "open", money: "any", milestoneId: null },
      );
      return finished({ ...context.input, tarefas, total: tarefas.length });
    }
    if (settings.operation === "create-each") {
      return createEach(settings, context.stepId, context.input, tools.tasks);
    }
    return perItem(context, settings.list, async ({ input, stepId, taskId }) => {
      if (settings.operation === "create") return create(settings, stepId, input, tools.tasks);
      const targetId = targetOf(settings.target, input, taskId);
      if (targetId === null) return failed("task-not-found");
      return act(settings, targetId, input, tools.tasks);
    });
  },
});

function targetOf(
  target: TaskActionSettings["target"],
  input: FlowData,
  taskId: string | null,
): string | null {
  if (target.from === "flow") return taskId;
  if (target.from === "task") return target.taskId;
  const value = input[target.name];
  return typeof value === "string" ? value : null;
}
