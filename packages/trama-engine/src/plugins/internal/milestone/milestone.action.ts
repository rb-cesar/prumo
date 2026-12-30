import { z } from "zod";
import {
  type BlockResult,
  type BlockRun,
  type DeliveredField,
  defineOutput,
  failed,
  finished,
} from "../../../kernel/block.ts";
import type { ActionDescription } from "../../../kernel/description.ts";
import { FIELDS, type FlowField, fits, textOf } from "../../../model/data.ts";
import { moneyOf } from "../../../model/money.ts";
import { perItem } from "../../../model/per-item.ts";
import {
  fieldNeededBy,
  isBlank,
  resolveValue,
  valueSourceSchema,
} from "../../../model/value-source.ts";

const directionSchema = z.enum(["expense", "income"]);

const operationSchema = z.enum([
  "create-task",
  "create",
  "list",
  "change",
  "close",
  "reopen",
  "delete",
]);
export type MilestoneOperation = z.output<typeof operationSchema>;

const settingsSchema = z.object({
  /** Os fluxos salvos antes só criavam tarefa. */
  operation: operationSchema.optional(),
  /** Só ao mudar, fechar, reabrir e apagar sem escolher um: o campo que traz o id. */
  idField: z.string().nullable().optional(),
  /** Para agir a cada item de uma lista. */
  list: z.string().nullable().optional(),
  /** Só ao buscar. */
  situation: z.enum(["open", "closed", "all"]).optional(),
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

/** As que agem num milestone que já existe. */
const operationOf = ({ operation }: MilestoneActionSettings) => operation ?? "create-task";

const onExisting = (operation: MilestoneOperation) =>
  ["change", "close", "reopen", "delete"].includes(operation);

function isMissing(settings: MilestoneActionSettings): boolean {
  const { milestoneId, idField = null, title, dueDate, amount } = settings;
  const operation = operationOf(settings);
  if (operation === "list") return false;
  if (operation === "create") return title === null || [title, dueDate].some(isBlank);
  if (operation === "create-task") {
    return milestoneId === null || title === null || [title, dueDate, amount].some(isBlank);
  }
  if (milestoneId === null && idField === null) return true;
  if (operation !== "change") return false;
  return (title === null && dueDate === null) || [title, dueDate].some(isBlank);
}

function neededFields(settings: MilestoneActionSettings): FlowField[] {
  const { idField = null, title, dueDate, amount, list = null } = settings;
  const operation = operationOf(settings);
  if (operation === "list") return [];
  if (list !== null) return [{ name: list, kind: "list" }];
  const id = onExisting(operation) && idField !== null ? idField : null;
  return [
    ...(id === null ? [] : [{ name: id, kind: "text" as const }]),
    ...fieldNeededBy(title, "text"),
    ...fieldNeededBy(dueDate, "date"),
    ...(operation === "create-task" ? fieldNeededBy(amount, "number") : []),
  ];
}

function delivers(settings: MilestoneActionSettings): DeliveredField[] {
  const { list = null } = settings;
  const operation = operationOf(settings);
  if (operation === "list") {
    return [
      { name: "milestones", kind: "list", example: [] },
      { name: "total", kind: "number", example: null },
    ];
  }
  if (list !== null) return [];
  const writesTitle = operation === "create" || operation === "create-task";
  return writesTitle ? [{ ...FIELDS.title, example: null }] : [];
}

type Run = BlockRun<MilestoneActionSettings>;

async function createTask({ settings, input, stepId, tools }: Run): Promise<BlockResult> {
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
}

async function act(run: Run): Promise<BlockResult> {
  const { settings, input, stepId, tools } = run;
  const { idField = null } = settings;
  const operation = operationOf(settings);
  if (operation === "create-task") return createTask(run);
  const title = String(resolveValue(settings.title, input) ?? "").trim() || null;
  const dueDate = resolveValue(settings.dueDate, input);
  if (dueDate !== null && !fits(dueDate, "date")) return failed("invalid-data");
  const due = dueDate as string | null;
  if (operation === "create") {
    if (title === null) return failed("missing-title");
    await tools.milestones.create({ id: stepId, title, dueDate: due });
    return finished({ ...input, [FIELDS.title.name]: title });
  }
  const id = idField === null ? settings.milestoneId : input[idField];
  const notFound = () => failed("invalid-data", "O milestone não existe mais.");
  if (typeof id !== "string") return notFound();
  if (operation === "delete") {
    await tools.milestones.remove(id);
    return finished(input);
  }
  const done =
    operation === "change"
      ? await tools.milestones.change(id, { title, dueDate: due })
      : await tools.milestones.setClosed(id, operation === "close");
  return done ? finished(input) : notFound();
}

const WHICH = {
  name: "milestoneId",
  label: "Qual milestone",
  kind: "milestone-target",
  required: true,
} as const;
const TITLE = {
  name: "title",
  label: "Nome",
  kind: "text-value",
  example: "Reforma ou {titulo}",
} as const;
const DUE_DATE = {
  name: "dueDate",
  label: "Prazo",
  kind: "date",
  example: "25/01/2027 ou {prazo}",
} as const;

const onExistingOne = (operation: MilestoneOperation, title: string, purpose: string) => ({
  operation,
  title,
  purpose,
  asksFirst: true,
  listKey: "list" as const,
  fills: { idField: "id" },
  params: [WHICH],
});

const ACTIONS: ActionDescription[] = [
  {
    operation: "list",
    title: "Buscar milestones",
    purpose: "Traz a lista `milestones` (titulo, prazo, tarefas, concluidas).",
    params: [
      {
        name: "situation",
        label: "Quais",
        kind: "choice",
        options: { open: "Abertos", closed: "Fechados", all: "Todos" },
      },
    ],
  },
  {
    operation: "create",
    title: "Criar milestone",
    purpose: "Cria um milestone, um objetivo que junta tarefas.",
    asksFirst: true,
    listKey: "list",
    params: [{ ...TITLE, required: true }, DUE_DATE],
  },
  {
    operation: "create-task",
    title: "Criar tarefa num milestone",
    purpose: "Cria uma tarefa dentro de um milestone.",
    asksFirst: true,
    listKey: "list",
    params: [
      WHICH,
      { ...TITLE, required: true },
      DUE_DATE,
      { name: "amount", label: "Valor", kind: "number", example: "45,90 ou {valor}" },
      {
        name: "direction",
        label: "Se tiver valor, é",
        kind: "choice",
        options: { expense: "A pagar", income: "A receber" },
        when: ({ amount }) => Boolean(amount),
      },
    ],
  },
  {
    ...onExistingOne("change", "Mudar milestone", "Troca o nome ou o prazo."),
    params: [WHICH, TITLE, DUE_DATE],
  },
  onExistingOne("close", "Fechar milestone", "Conclui um milestone."),
  onExistingOne("reopen", "Reabrir milestone", "Volta um milestone para aberto."),
  onExistingOne("delete", "Apagar milestone", "Apaga; as tarefas ficam."),
];

/** Action: busca, cria, muda, fecha e apaga milestones, ou cria uma tarefa num deles. */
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
  actions: ACTIONS,
  reads: ({ operation }) => operation === "list",
  touchesMoney: (settings) => operationOf(settings) === "create-task" && settings.amount !== null,
  isMissingText: isMissing,
  needs: neededFields,
  delivers,
  async run(context) {
    const { settings, input, tools } = context;
    if (settings.operation === "list") {
      const milestones = await tools.milestones.list(settings.situation ?? "open");
      return finished({ ...input, milestones, total: milestones.length });
    }
    return perItem(context, settings.list ?? null, act);
  },
});
