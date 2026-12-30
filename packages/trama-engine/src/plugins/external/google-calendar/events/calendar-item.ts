/* Um evento da agenda como a API o entrega, antes da tradução, e os dados que ele vira no fluxo. */

import type { ExternalSignal } from "../../../../events/signal.ts";
import type { FlowData } from "../../../../model/data.ts";
import { CALENDAR_SERVICE } from "../service.ts";

export type CalendarItem = {
  calendarId: string;
  /** Vai no campo `evento`: é opaco para o motor e volta na hora de mudar. */
  reference: string;
  title: string;
  /** `AAAA-MM-DD`. */
  date: string | null;
  /** `HH:MM`; `null` no evento de dia inteiro. */
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  description: string | null;
  isCancelled: boolean;
  /** Quando foi mexido na agenda. */
  changedAt: Date;
  /** `null` no evento de dia inteiro. */
  startsAt: Date | null;
  taskId: string | null;
};

/** Os nomes que a pessoa vê no código do Node. */
const dataOf = (item: CalendarItem): FlowData => ({
  evento: item.reference,
  titulo: item.title,
  dia: item.date,
  inicio: item.startTime,
  fim: item.endTime,
  local: item.location,
  descricao: item.description,
  situacao: item.isCancelled ? "cancelado" : "marcado",
});

export function signalOf(
  item: CalendarItem,
  { type, key, at, now }: { type: string; key: string; at: Date; now: Date },
): ExternalSignal {
  return {
    kind: "external",
    service: CALENDAR_SERVICE,
    type,
    channel: item.calendarId,
    key,
    at,
    now,
    taskId: item.taskId,
    data: dataOf(item),
  };
}
