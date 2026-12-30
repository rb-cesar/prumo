import { createExternalEventFactory } from "../../../../external/external-event-factory.ts";
import { eventChanged } from "./event-changed.ts";
import { eventCreated } from "./event-created.ts";
import { eventStarting } from "./event-starting.ts";

export type { CalendarItem } from "./calendar-item.ts";

export type CalendarEventType = "event-created" | "event-changed" | "event-starting";

export const calendarEventFactory = createExternalEventFactory([
  eventCreated,
  eventChanged,
  eventStarting,
]);
