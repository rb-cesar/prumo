import type { NoticeItem } from "@prumo/shared/schemas/chat-notice.schema";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";
import { dayOf, momentAt } from "trama-engine";

const DAY_IN_MS = 86_400_000;

/**
 * As tarefas abertas com hora marcada: o aviso das que já chegaram hoje e o instante da próxima, que é
 * quando o relógio precisa acordar.
 */
export function timeNoticesOf(tasks: readonly ListedTask[], now: Date, timeZone: string) {
  const today = dayOf(now, timeZone);
  const items: NoticeItem[] = [];
  let next: Date | undefined;
  for (const { id, title, status, dueDate, dueTime, inCalendar } of tasks) {
    if (status !== "open" || dueDate === null || dueTime === null || dueDate < today) continue;
    const [hour = 0, minute = 0] = dueTime.split(":").map(Number);
    const daysAhead = (Date.parse(dueDate) - Date.parse(today)) / DAY_IN_MS;
    const at = momentAt(now, daysAhead, hour, minute, timeZone);
    if (at > now) {
      if (next === undefined || at < next) next = at;
      continue;
    }
    const key = `time:${id}:${dueDate}T${dueTime}`;
    // Com evento na agenda, quem toca o celular na hora é ela.
    items.push({ key, subject: "time", text: title, taskId: id, ringsElsewhere: inCalendar });
  }
  return { items, next };
}
