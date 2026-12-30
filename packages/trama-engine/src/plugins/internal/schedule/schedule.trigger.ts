import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { dailyStart, dayOf, timeOf, weekdayOf } from "../../../model/moments.ts";

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** Trigger: todo dia, num horário. */
export const scheduleTrigger = defineInput({
  type: "schedule-trigger",
  family: "input",
  settings: z.object({
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "invalid-time"),
    /** 0 é domingo; vazio é todo dia. */
    weekdays: z.array(z.number().int().min(0).max(6)).optional(),
  }),
  initialSettings: { time: "08:00" },
  actions: [
    {
      operation: "start",
      title: "Em um horário",
      purpose: "Todo dia ou em dias da semana.",
      summarize: ({ time, weekdays }) => {
        const days = ((weekdays as number[] | undefined) ?? []).map((day) => WEEKDAYS[day]);
        const isDaily = days.length === 0 || days.length === WEEKDAYS.length;
        return `${isDaily ? "Todo dia" : `Toda ${days.join(", ")}`}, ${time}`;
      },
      params: [
        { name: "time", label: "Hora", kind: "clock", required: true, example: "18:00" },
        { name: "weekdays", label: "Em quais dias (nenhum é todo dia)", kind: "weekdays" },
      ],
    },
  ],
  sample: { data: "2026-12-22", hora: "08:00" },
  bringsTask: false,
  startsNow: (_settings, now, timeZone) => ({
    data: dayOf(now, timeZone),
    hora: timeOf(now, timeZone),
  }),
  start(signal, { time, weekdays = [] }, activeSince) {
    if (signal.kind !== "tick") return null;
    const start = dailyStart(signal.now, time, activeSince, signal.timeZone);
    if (start === null || weekdays.length === 0) return start;
    // O dia da semana é o do horário que chegou, que pode ter sido ontem.
    return weekdays.includes(weekdayOf(new Date(`${start.key}T12:00:00Z`), "UTC")) ? start : null;
  },
});
