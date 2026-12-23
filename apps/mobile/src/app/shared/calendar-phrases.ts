/* As frases dos Nodes da Google Agenda. */

import type { CalendarTriggerEvent, FlowSettingsOf } from "trama-engine/editor";
import { chosen, type Part, text } from "./flow-phrase-parts";

const EVENT_PHRASES: Record<CalendarTriggerEvent, string> = {
  created: "for criado",
  changed: "mudar",
  starting: "estiver para começar",
};

export function calendarTriggerPhrase({
  event,
  calendar,
}: FlowSettingsOf<"calendar-trigger">): Array<Part<FlowSettingsOf<"calendar-trigger">>> {
  return [
    text("Quando um evento "),
    chosen("event", event === null ? undefined : EVENT_PHRASES[event]),
    text(" na agenda "),
    chosen("calendar", calendar?.name),
  ];
}

export function calendarActionPhrase({
  operation,
  calendar,
}: FlowSettingsOf<"calendar-action">): Array<Part<FlowSettingsOf<"calendar-action">>> {
  if (operation === null) return [chosen("operation", undefined)];
  if (operation === "change") return [text("Mudar o evento que chegou")];
  return [text("Criar um evento na agenda "), chosen("calendar", calendar?.name)];
}
