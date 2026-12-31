import { z } from "zod";

/** A conversa é uma só: o app é de uma pessoa. */
export const YUNA_CONVERSATION = "eu";

/** O endereço que o Firebase dá ao aparelho para ele receber notificações. */
export const deviceSchema = z.object({ token: z.string().min(1).max(500) });

/** O assunto junta os avisos numa mensagem; a ordem aqui é a ordem na conversa. */
export const noticeSubjectSchema = z.enum([
  "time",
  "due",
  "agenda",
  "emails",
  "automations",
  "routine",
]);

export const noticeItemSchema = z.object({
  /** O mesmo aviso tem sempre a mesma chave, e aparece uma vez só. */
  key: z.string().min(1).max(200),
  subject: noticeSubjectSchema,
  /** A frase do aviso; numa tarefa, o título dela. */
  text: z.string().min(1).max(4000),
  /** Com tarefa, o aviso vem com a caixa dela. */
  taskId: z.string().optional(),
  /** Outro app já toca o celular por isto (a Google Agenda): não vira notificação. */
  ringsElsewhere: z.boolean().optional(),
});

export type NoticeSubject = z.output<typeof noticeSubjectSchema>;
export type NoticeItem = z.output<typeof noticeItemSchema>;
/** A parte `data-tasks` de uma mensagem: a caixa de tarefas do aviso. */
export type NoticeTasks = { tasks: { id: string; title: string }[] };
