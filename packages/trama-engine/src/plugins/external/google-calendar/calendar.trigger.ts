import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import type { FlowData } from "../../../model/data.ts";
import { calendarChoiceSchema } from "./calendar-choice.ts";
import { CALENDAR_SERVICE } from "./service.ts";

const calendarEventSchema = z.enum(["created", "changed", "starting"]);
export type CalendarTriggerEvent = z.output<typeof calendarEventSchema>;

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  event: calendarEventSchema.nullable(),
  calendar: calendarChoiceSchema.nullable(),
  /** Só conta em "estiver para começar". */
  minutesBefore: z.union([z.literal(10), z.literal(30), z.literal(60)]),
});
export type CalendarTriggerSettings = z.output<typeof settingsSchema>;

const SAMPLE_EVENT: FlowData = {
  evento: "exemplo",
  titulo: "Dentista",
  dia: "2026-12-23",
  inicio: "09:00",
  fim: "10:00",
  local: "Centro",
  descricao: "Levar os exames",
  situacao: "marcado",
};

const MINUTE_IN_MS = 60_000;

/** Trigger: um evento é criado, muda ou está para começar numa agenda. */
export const calendarTrigger = defineInput({
  type: "calendar-trigger",
  family: "input",
  settings: settingsSchema,
  initialSettings: { event: null, calendar: null, minutesBefore: 30 },
  actions: [
    {
      operation: "start",
      title: "Quando algo acontecer na agenda",
      purpose: "Um evento é criado, muda ou está para começar; o nome dele é {titulo}.",
      params: [
        { name: "calendar", label: "Agenda", kind: "calendar", required: true },
        {
          name: "event",
          label: "Quando um evento",
          kind: "choice",
          required: true,
          options: { created: "For criado", changed: "Mudar", starting: "Estiver para começar" },
        },
        {
          name: "minutesBefore",
          label: "Quanto antes",
          kind: "choice",
          options: { "10": "10 min", "30": "30 min", "60": "1 h" },
          isNumeric: true,
          when: ({ event }) => event === "starting",
        },
      ],
    },
  ],
  sample: SAMPLE_EVENT,
  bringsTask: false,
  isIncomplete: ({ event, calendar }) => event === null || calendar === null,
  listensTo: ({ event, calendar }) =>
    event === null || calendar === null
      ? null
      : { service: CALENDAR_SERVICE, channel: calendar.id },
  start(signal, { event, calendar, minutesBefore }, activeSince) {
    if (signal.kind !== "external" || signal.service !== CALENDAR_SERVICE) return null;
    if (signal.channel !== calendar?.id || signal.type !== `event-${event}`) return null;
    if (event === "starting") {
      // O que já estava para começar quando o fluxo foi ligado também vale.
      const left = signal.at.getTime() - signal.now.getTime();
      if (left <= 0 || left > minutesBefore * MINUTE_IN_MS) return null;
    } else if (signal.at <= activeSince) {
      return null;
    }
    return { key: signal.key, taskId: signal.taskId, data: signal.data };
  },
});
