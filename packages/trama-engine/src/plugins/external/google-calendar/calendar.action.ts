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
import { type FlowData, type FlowField, fits } from "../../../model/data.ts";
import { perItem } from "../../../model/per-item.ts";
import {
  fieldNeededBy,
  fieldsNeededByText,
  isEmptyText,
  resolveText,
  resolveValue,
  type TextSource,
  textSourceSchema,
  type ValueSource,
  valueSourceSchema,
} from "../../../model/value-source.ts";
import type { CalendarOutcome } from "../../../ports/calendar.ts";
import { calendarChoiceSchema } from "./calendar-choice.ts";

const operationSchema = z.enum(["create", "change", "list", "get", "delete"]);
export type CalendarOperation = z.output<typeof operationSchema>;

const durationSchema = z.union([z.literal(30), z.literal(60), z.literal(120)]);
export type CalendarDuration = z.output<typeof durationSchema>;

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  operation: operationSchema.nullable(),
  /** Só ao criar: em qual agenda. Ao mudar, vale a do evento. */
  calendar: calendarChoiceSchema.nullable(),
  /** Só ao mudar: o campo que traz o evento. */
  event: valueSourceSchema.nullable(),
  /** Daqui para baixo, `null` é vazio ao criar e "não muda" ao mudar. */
  title: textSourceSchema.nullable(),
  day: valueSourceSchema.nullable(),
  time: valueSourceSchema.nullable(),
  isAllDay: z.boolean(),
  duration: durationSchema.nullable(),
  description: textSourceSchema.nullable(),
  location: textSourceSchema.nullable(),
  reminder: z.union([z.literal(10), z.literal(30), z.literal(60)]).nullable(),
  /** Só ao buscar: quantos dias à frente. */
  days: z.number().int().min(1).max(60).optional(),
  /** Para agir a cada item de uma lista. */
  list: z.string().nullable().optional(),
});
export type CalendarActionSettings = z.output<typeof settingsSchema>;

const DEFAULT_DURATION = 60;

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields(settings: CalendarActionSettings): FlowField[] {
  const { operation, event, title, day, time, isAllDay, list = null } = settings;
  if (operation === "list") return [];
  if (list !== null) return [{ name: list, kind: "list" }];
  const asEvent = operation === "create" ? [] : fieldNeededBy(event, "text");
  if (operation === "get" || operation === "delete") return asEvent;
  // Descrição e local ficam de fora: são enfeite, e chegar vazio não segura o fluxo.
  return [
    ...asEvent,
    ...fieldsNeededByText(title),
    ...fieldNeededBy(day, "date"),
    ...(isAllDay ? [] : fieldNeededBy(time, "time")),
  ];
}

const isEmpty = (source: TextSource | null) => isEmptyText(source);

function isMissing(settings: CalendarActionSettings): boolean {
  const { operation, calendar, event, title, day, time, isAllDay } = settings;
  if (operation === null) return true;
  if (operation === "list") return calendar === null;
  if (operation === "get" || operation === "delete") return isEmpty(event);
  if (operation === "create") {
    return calendar === null || isEmpty(title) || isEmpty(day) || (!isAllDay && isEmpty(time));
  }
  const changes = [title, day, isAllDay ? null : time, settings.description, settings.location];
  const changesNothing =
    changes.every(isEmpty) && !isAllDay && settings.duration === null && settings.reminder === null;
  return isEmpty(event) || changesNothing;
}

/** O texto montado; `undefined` se foi pedido e não veio nada. */
function readText(source: TextSource | null, input: FlowData): string | null | undefined {
  if (source === null) return null;
  return resolveText(source, input) ?? undefined;
}

/** O valor do campo, se serve; `null` para o que não foi pedido; `undefined` se não serve. */
function readField(
  source: ValueSource | null,
  input: FlowData,
  kind: FlowField["kind"],
): string | null | undefined {
  if (source === null) return null;
  const value = resolveValue(source, input);
  return fits(value, kind) ? String(value) : undefined;
}

const resultOf = (outcome: CalendarOutcome, output: FlowData): BlockResult => {
  if (outcome === "done") return finished(output);
  return failed(outcome === "not-connected" ? "calendar-not-connected" : "event-not-found");
};

type Run = BlockRun<CalendarActionSettings>;

const notDone = (outcome: "event-not-found" | "not-connected") =>
  failed(outcome === "not-connected" ? "calendar-not-connected" : "event-not-found");

async function write({ settings, input, stepId, taskId, tools }: Run): Promise<BlockResult> {
  const title = readText(settings.title, input);
  if (title === undefined) return failed("missing-title");
  const date = readField(settings.day, input, "date");
  if (date === undefined) return failed("missing-due-date", "Faltou o dia.");
  const time = settings.isAllDay ? null : readField(settings.time, input, "time");
  if (time === undefined) return failed("invalid-data", "Faltou a hora.");
  // Descrição e local vazios não seguram o evento.
  const fields = {
    time,
    description: resolveText(settings.description, input),
    location: resolveText(settings.location, input),
    reminderInMinutes: settings.reminder,
  };
  if (settings.operation === "create") {
    if (title === null || date === null || settings.calendar === null) {
      return failed("invalid-data");
    }
    const outcome = await tools.calendar.create({
      ...fields,
      id: stepId,
      calendarId: settings.calendar.id,
      title,
      date,
      durationInMinutes: settings.duration ?? DEFAULT_DURATION,
      taskId,
    });
    return resultOf(outcome, { ...input, titulo: title, dia: date });
  }
  const event = readField(settings.event, input, "text");
  if (typeof event !== "string") return failed("event-not-found");
  const outcome = await tools.calendar.change({
    ...fields,
    event,
    title,
    date,
    isAllDay: settings.isAllDay,
    durationInMinutes: settings.duration,
  });
  return resultOf(outcome, {
    ...input,
    ...(title === null ? {} : { titulo: title }),
    ...(date === null ? {} : { dia: date }),
  });
}

async function act(run: Run): Promise<BlockResult> {
  const { settings, input, tools } = run;
  if (settings.operation !== "get" && settings.operation !== "delete") return write(run);
  const event = readField(settings.event, input, "text");
  if (typeof event !== "string") return failed("event-not-found");
  if (settings.operation === "delete") {
    return resultOf(await tools.calendar.remove(event), input);
  }
  const found = await tools.calendar.find(event);
  return typeof found === "string" ? notDone(found) : finished({ ...input, ...found });
}

function delivers({ operation, list = null }: CalendarActionSettings): DeliveredField[] {
  if (operation === "list") {
    return [
      { name: "eventos", kind: "list", example: [] },
      { name: "total", kind: "number", example: null },
    ];
  }
  if (list !== null || operation !== "get") return [];
  return [
    { name: "titulo", kind: "text", example: null },
    { name: "dia", kind: "date", example: null },
    { name: "inicio", kind: "time", example: null },
    { name: "fim", kind: "time", example: null },
    { name: "local", kind: "text", example: null },
    { name: "descricao", kind: "text", example: null },
  ];
}

const CALENDAR = { name: "calendar", label: "Agenda", kind: "calendar", required: true } as const;
const EVENT = {
  name: "event",
  label: "Qual evento",
  kind: "text-value",
  required: true,
  example: "{evento}",
} as const;
const hasTime = (settings: Readonly<Record<string, unknown>>) => !settings.isAllDay;

const WRITTEN = [
  { name: "title", label: "Nome", kind: "text", example: "Pagar {titulo}" },
  { name: "day", label: "Dia", kind: "date", example: "25/01/2027 ou {prazo}" },
  { name: "isAllDay", label: "Dia inteiro", kind: "flag" },
  { name: "time", label: "Hora", kind: "time", example: "09:00", when: hasTime },
  {
    name: "duration",
    label: "Duração",
    kind: "choice",
    options: { "30": "30 min", "60": "1 h", "120": "2 h" },
    isNumeric: true,
    when: hasTime,
  },
  { name: "description", label: "Descrição", kind: "text", multiline: true },
  { name: "location", label: "Local", kind: "text" },
  {
    name: "reminder",
    label: "Lembrete",
    kind: "choice",
    options: { "": "Sem", "10": "10 min", "30": "30 min", "60": "1 h" },
    isNumeric: true,
  },
] as const;

const ON_EVENT = { listKey: "list", fills: { event: "evento" } } as const;

const ACTIONS: ActionDescription[] = [
  {
    operation: "list",
    title: "Buscar eventos",
    purpose: "Traz a lista `eventos` (titulo, dia, inicio, fim, local).",
    preset: { days: 7 },
    params: [
      CALENDAR,
      {
        name: "days",
        label: "Nos próximos",
        kind: "choice",
        options: { "1": "1 dia", "7": "7 dias", "30": "30 dias" },
        isNumeric: true,
      },
    ],
  },
  {
    ...ON_EVENT,
    operation: "get",
    title: "Ver um evento",
    purpose: "Lê os dados de um evento.",
    params: [EVENT],
  },
  {
    operation: "create",
    title: "Criar evento",
    purpose: "Cria um evento; um lembrete é um evento com `reminder`.",
    asksFirst: true,
    listKey: "list",
    params: [
      CALENDAR,
      ...WRITTEN.map((param) =>
        ["title", "day", "time"].includes(param.name)
          ? { ...param, required: true as const }
          : param,
      ),
    ],
  },
  {
    ...ON_EVENT,
    operation: "change",
    title: "Mudar evento",
    purpose: "Muda um evento; só o que for preenchido.",
    asksFirst: true,
    params: [EVENT, ...WRITTEN],
  },
  {
    ...ON_EVENT,
    operation: "delete",
    deletes: true,
    title: "Apagar evento",
    purpose: "Apaga um evento.",
    asksFirst: true,
    params: [EVENT],
  },
];

/** Action: busca, cria, muda e apaga eventos. */ export const calendarAction = defineOutput({
  type: "calendar-action",
  family: "output",
  isOutside: true,
  settings: settingsSchema,
  initialSettings: {
    operation: null,
    calendar: null,
    event: null,
    title: null,
    day: null,
    time: null,
    isAllDay: false,
    duration: null,
    description: null,
    location: null,
    reminder: null,
  },
  needsTask: false,
  actions: ACTIONS,
  reads: ({ operation }) => operation === "list" || operation === "get",
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  delivers,
  async run(context) {
    const { settings, input, tools } = context;
    if (settings.operation !== "list") return perItem(context, settings.list ?? null, act);
    if (settings.calendar === null) return failed("invalid-data");
    const eventos = await tools.calendar.list(settings.calendar.id, settings.days ?? 7);
    if (typeof eventos === "string") return notDone(eventos);
    return finished({ ...input, eventos, total: eventos.length });
  },
});
