/* Um e-mail como o Gmail o entrega, no formato que o plugin usa. */

import { dayOf, type ListedEmail, timeOf } from "trama-engine";
import type { MailMessage, MailPart } from "../infra/google/google-mail-api.ts";

/** O texto vai para a IA ler: tem um teto. */
const MOST_TEXT = 4000;

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

const unescaped = (text: string) =>
  text.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity);

const headerOf = (message: MailMessage, name: string) =>
  message.payload?.headers?.find((header) => header.name.toLowerCase() === name)?.value ?? "";

export const receivedAtOf = (message: MailMessage) => new Date(Number(message.internalDate ?? 0));

export function emailOf(message: MailMessage, timeZone: string | undefined): ListedEmail {
  const receivedAt = receivedAtOf(message);
  return {
    email: message.id,
    de: headerOf(message, "from"),
    assunto: headerOf(message, "subject"),
    trecho: unescaped(message.snippet ?? ""),
    dia: dayOf(receivedAt, timeZone),
    hora: timeOf(receivedAt, timeZone),
    link: `https://mail.google.com/mail/u/0/#inbox/${message.id}`,
  };
}

function bodyOf(part: MailPart, mimeType: string): string | null {
  if (part.mimeType === mimeType && part.body?.data) {
    return Buffer.from(part.body.data, "base64url").toString("utf8");
  }
  for (const inner of part.parts ?? []) {
    const found = bodyOf(inner, mimeType);
    if (found !== null) return found;
  }
  return null;
}

const withoutMarkup = (html: string) =>
  unescaped(html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "));

/** O texto do e-mail; o que só veio em HTML perde as marcas. */
export function textOfEmail({ payload = {}, snippet = "" }: MailMessage): string {
  const html = bodyOf(payload, "text/html");
  const text = bodyOf(payload, "text/plain") ?? (html === null ? null : withoutMarkup(html));
  return (text ?? unescaped(snippet))
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim()
    .slice(0, MOST_TEXT);
}
