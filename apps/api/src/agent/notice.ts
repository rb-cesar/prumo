import {
  type NoticeItem,
  type NoticeSubject,
  type NoticeTasks,
  noticeSubjectSchema,
} from "@prumo/shared/schemas/chat-notice.schema";
import type { UIMessage } from "ai";
import type { PhoneAlert } from "../infra/push/push-sender.ts";

const HEADINGS: Record<NoticeSubject, string> = {
  time: "Chegou a hora:",
  due: "Para hoje:",
  agenda: "Mudei pela agenda:",
  emails: "E-mails novos:",
  automations: "Automações:",
  routine: "Rotina:",
};

/** Uma mensagem pronta, sem IA: um trecho por assunto, e a caixa de tarefas logo abaixo do dele. */
export function noticeMessageOf(items: readonly NoticeItem[], id: string): UIMessage {
  const parts: UIMessage["parts"] = [];
  for (const subject of noticeSubjectSchema.options) {
    const ofSubject = items.filter((item) => item.subject === subject);
    if (ofSubject.length === 0) continue;
    const lines = ofSubject.filter(({ taskId }) => taskId === undefined).map(({ text }) => text);
    parts.push({ type: "text", text: [HEADINGS[subject], ...lines].join("\n") });
    const tasks = ofSubject.flatMap(({ taskId, text }) =>
      taskId === undefined ? [] : [{ id: taskId, title: text }],
    );
    if (tasks.length > 0) parts.push({ type: "data-tasks", data: { tasks } satisfies NoticeTasks });
  }
  return { id, role: "assistant", parts };
}

/** A notificação leva pouco texto: o resto está na conversa. */
const MOST_ALERT_CHARACTERS = 1000;

/** A mesma mensagem como notificação; `null` quando não há o que tocar no celular. */
export function phoneAlertOf(items: readonly NoticeItem[]): PhoneAlert | null {
  const ringing = items.filter(({ ringsElsewhere }) => !ringsElsewhere);
  if (ringing.length === 0) return null;
  const lines = noticeMessageOf(ringing, "").parts.map((part) => {
    if (part.type === "text") return part.text;
    const { tasks } = (part as { data: NoticeTasks }).data;
    return tasks.map(({ title }) => title).join("\n");
  });
  return { title: "Yuna", body: lines.join("\n").slice(0, MOST_ALERT_CHARACTERS) };
}
