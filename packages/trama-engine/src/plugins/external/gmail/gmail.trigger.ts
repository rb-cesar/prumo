import { z } from "zod";
import { defineInput } from "../../../kernel/block.ts";
import { type FlowData, plainText } from "../../../model/data.ts";
import { GMAIL_INBOX, GMAIL_SERVICE } from "./service.ts";

const settingsSchema = z.object({
  /** Parte do nome ou do endereço de quem manda; `null` é qualquer um. */
  from: z.string().nullable(),
  /** Parte do assunto; `null` é qualquer um. */
  subject: z.string().nullable(),
});
export type GmailTriggerSettings = z.output<typeof settingsSchema>;

const SAMPLE_EMAIL: FlowData = {
  email: "exemplo",
  de: "Loja <contato@loja.com>",
  assunto: "Seu pedido saiu para entrega",
  trecho: "Olá! Seu pedido está a caminho.",
  dia: "2026-12-23",
  hora: "09:00",
  link: "https://mail.google.com/mail/u/0/#inbox/exemplo",
};

/** Sem olhar maiúsculas nem acentos; um filtro vazio aceita tudo. */
const matches = (value: unknown, wanted: string | null) =>
  wanted === null || plainText(String(value ?? "")).includes(plainText(wanted));

/** Trigger: chega um e-mail de quem, ou com o assunto, que a pessoa disse. O filtro não usa IA. */
export const gmailTrigger = defineInput({
  type: "gmail-trigger",
  family: "input",
  settings: settingsSchema,
  initialSettings: { from: null, subject: null },
  actions: [
    {
      operation: "start",
      title: "Quando chegar um e-mail",
      purpose:
        "Chega um e-mail de um remetente ou com um assunto; diga `from`, `subject` ou os dois; o assunto é {assunto} e o remetente {de}.",
      params: [
        { name: "from", label: "De quem", kind: "plain", example: "banco@exemplo.com" },
        { name: "subject", label: "Assunto contém", kind: "plain", example: "fatura" },
      ],
    },
  ],
  sample: SAMPLE_EMAIL,
  bringsTask: false,
  // Sem filtro nenhum, todo e-mail rodaria a automação.
  isIncomplete: ({ from, subject }) => from === null && subject === null,
  listensTo: ({ from, subject }) =>
    from === null && subject === null ? null : { service: GMAIL_SERVICE, channel: GMAIL_INBOX },
  start(signal, { from, subject }, activeSince) {
    if (signal.kind !== "external" || signal.service !== GMAIL_SERVICE) return null;
    if (signal.at <= activeSince) return null;
    if (!matches(signal.data.de, from) || !matches(signal.data.assunto, subject)) return null;
    return { key: signal.key, taskId: null, data: signal.data };
  },
});
