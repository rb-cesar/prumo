import type { NoticeItem } from "@prumo/shared/schemas/chat-notice.schema";
import type { ListedTask } from "@prumo/shared/schemas/task.schema";

const twoDigits = (part: number) => String(part).padStart(2, "0");

/**
 * As tarefas de hoje cuja hora já chegou, e quanto falta para a próxima (`null` se não há outra hoje).
 * Quem calcula é o app: o servidor não fica olhando o relógio.
 */
export function timeNoticesOf(tasks: readonly ListedTask[], now: Date) {
  const today = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
  const items: NoticeItem[] = [];
  let nextInMs: number | null = null;
  for (const { id, title, status, dueDate, dueTime } of tasks) {
    if (status !== "open" || dueDate !== today || dueTime === null) continue;
    const at = new Date(`${dueDate}T${dueTime}:00`);
    const wait = at.getTime() - now.getTime();
    if (wait > 0) nextInMs = Math.min(wait, nextInMs ?? wait);
    else
      items.push({
        key: `time:${id}:${dueDate}T${dueTime}`,
        subject: "time",
        text: title,
        taskId: id,
      });
  }
  return { items, nextInMs };
}
