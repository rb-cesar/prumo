import { z } from "zod";
import { type BlockResult, defineOutput, failed, finished } from "../../../kernel/block.ts";
import { type FlowData, type FlowField, fits } from "../../../model/data.ts";
import { resolveValue, type ValueSource, valueSourceSchema } from "../../../model/value-source.ts";
import type { CalendarOutcome } from "../../../ports/calendar.ts";
import { calendarChoiceSchema } from "./calendar-choice.ts";

const operationSchema = z.enum(["create", "change"]);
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
  title: valueSourceSchema.nullable(),
  day: valueSourceSchema.nullable(),
  time: valueSourceSchema.nullable(),
  isAllDay: z.boolean(),
  duration: durationSchema.nullable(),
  description: valueSourceSchema.nullable(),
  location: valueSourceSchema.nullable(),
  reminder: z.union([z.literal(10), z.literal(30), z.literal(60)]).nullable(),
});
export type CalendarActionSettings = z.output<typeof settingsSchema>;

const DEFAULT_DURATION = 60;

/** Os campos que vêm do Node anterior, com o tipo que cada um precisa ter. */
function neededFields(settings: CalendarActionSettings): FlowField[] {
  const { operation, event, title, day, time, isAllDay } = settings;
  const wanted: Array<[ValueSource | null, FlowField["kind"]]> = [
    [operation === "change" ? event : null, "text"],
    [title, "text"],
    [day, "date"],
    [isAllDay ? null : time, "time"],
  ];
  // Descrição e local ficam de fora: são enfeite, e chegar vazio não segura o fluxo.
  return wanted.flatMap(([source, kind]) =>
    source?.from === "field" ? [{ name: source.name, kind }] : [],
  );
}

const isBlank = (source: ValueSource | null) =>
  source === null || (source.from === "fixed" ? source.value === "" : source.name === "");

function isMissing(settings: CalendarActionSettings): boolean {
  const { operation, calendar, event, title, day, time, isAllDay } = settings;
  if (operation === null) return true;
  if (operation === "create") {
    return calendar === null || isBlank(title) || isBlank(day) || (!isAllDay && isBlank(time));
  }
  const changes = [title, day, isAllDay ? null : time, settings.description, settings.location];
  const changesNothing =
    changes.every(isBlank) && !isAllDay && settings.duration === null && settings.reminder === null;
  return isBlank(event) || changesNothing;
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

/** Action: cria um evento, ou muda o que chegou pelo fluxo. */
export const calendarAction = defineOutput({
  type: "calendar-action",
  family: "output",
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
  touchesMoney: () => false,
  isMissingText: isMissing,
  needs: neededFields,
  async run({ settings, input, stepId, taskId, tools }) {
    const title = readField(settings.title, input, "text");
    if (title === undefined) return failed("missing-title");
    const date = readField(settings.day, input, "date");
    if (date === undefined) return failed("missing-due-date", "Faltou o dia.");
    const time = settings.isAllDay ? null : readField(settings.time, input, "time");
    if (time === undefined) return failed("invalid-data", "Faltou a hora.");
    // Descrição e local vazios não seguram o evento.
    const fields = {
      time,
      description: readField(settings.description, input, "text") ?? null,
      location: readField(settings.location, input, "text") ?? null,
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
  },
});
