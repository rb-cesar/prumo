import type { ExternalTranslator } from "../../../../external/external-event-factory.ts";
import { type CalendarItem, signalOf } from "./calendar-item.ts";

/** Um evento remarcado, editado ou cancelado. */
export const eventChanged: ExternalTranslator<"event-changed", CalendarItem> = {
  type: "event-changed",
  translate: (item, now) =>
    signalOf(item, {
      type: "event-changed",
      key: `${item.reference}:${item.changedAt.toISOString()}`,
      at: item.changedAt,
      now,
    }),
};
