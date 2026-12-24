import { describe, expect, it } from "vitest";
import { listenedChannels } from "../../../external/listening.ts";
import { makeEdge, makeFlow, makeNode, makeNotice } from "../../../testing/flow-builders.ts";
import { calendarAction } from "./calendar.action.ts";
import { calendarTrigger } from "./calendar.trigger.ts";
import { type CalendarItem, calendarEventFactory } from "./events/index.ts";

const activeSince = new Date("2026-12-23T10:00:00Z");
const home = { id: "casa", name: "Casa" };

const item = (fields: Partial<CalendarItem> = {}): CalendarItem => ({
  calendarId: "casa",
  reference: "a",
  title: "Dentista",
  date: "2026-12-23",
  startTime: "09:00",
  endTime: "10:00",
  location: null,
  description: null,
  isCancelled: false,
  changedAt: new Date("2026-12-23T11:00:00Z"),
  startsAt: new Date("2026-12-23T12:00:00Z"),
  taskId: null,
  ...fields,
});

const startOf = (
  type: "event-created" | "event-changed" | "event-starting",
  event: "created" | "changed" | "starting",
  { now = "2026-12-23T11:00:00Z", fields = {} as Partial<CalendarItem> } = {},
) => {
  const signal = calendarEventFactory.create(type, item(fields), new Date(now));
  if (signal === null) return null;
  return calendarTrigger.start(signal, { event, calendar: home, minutesBefore: 30 }, activeSince);
};

describe("plugin da Google Agenda", () => {
  it("o Trigger só começa na agenda escolhida, no acontecimento escolhido", () => {
    expect(startOf("event-created", "created")?.data.titulo).toBe("Dentista");
    expect(startOf("event-created", "changed")).toBeNull();
    expect(startOf("event-created", "created", { fields: { calendarId: "outra" } })).toBeNull();
  });

  it("ignora o que mudou antes de o fluxo ser ligado", () => {
    const changedAt = new Date("2026-12-23T09:00:00Z");

    expect(startOf("event-changed", "changed", { fields: { changedAt } })).toBeNull();
  });

  it("começa dentro da antecedência pedida, e não depois do início", () => {
    const at = (now: string) => startOf("event-starting", "starting", { now });

    expect(at("2026-12-23T11:29:00Z")).toBeNull();
    expect(at("2026-12-23T11:30:00Z")).not.toBeNull();
    expect(at("2026-12-23T12:00:00Z")).toBeNull();
  });

  it("só pede para escutar as agendas dos fluxos ligados e completos", () => {
    const trigger = makeNode("in", "calendar-trigger", { event: "created", calendar: home });
    const nodes = [trigger, makeNotice("out")];
    const flow = makeFlow(nodes, [makeEdge("in", "out")]);

    expect(listenedChannels([flow])).toEqual(new Map([["google-calendar", ["casa"]]]));
    expect(listenedChannels([{ ...flow, activeSince: null }]).size).toBe(0);
    expect(listenedChannels([makeFlow([trigger], [])]).size).toBe(0);
  });

  it("a Action só está pronta para criar com agenda, título, dia e hora", () => {
    const ready = {
      ...calendarAction.initialSettings,
      operation: "create" as const,
      calendar: home,
      title: { from: "field" as const, name: "titulo" },
      day: { from: "fixed" as const, value: "2026-12-24" },
    };

    expect(calendarAction.isMissingText(ready)).toBe(true);
    expect(calendarAction.isMissingText({ ...ready, isAllDay: true })).toBe(false);
  });

  it("mudar sem preencher nada ainda não vale", () => {
    const change = {
      ...calendarAction.initialSettings,
      operation: "change" as const,
      event: { from: "field" as const, name: "evento" },
    };

    expect(calendarAction.isMissingText(change)).toBe(true);
    expect(calendarAction.isMissingText({ ...change, duration: 30 })).toBe(false);
  });
});
