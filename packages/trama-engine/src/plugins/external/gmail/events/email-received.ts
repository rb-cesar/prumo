import type { ExternalTranslator } from "../../../../external/external-event-factory.ts";
import type { ListedEmail } from "../../../../ports/email.ts";
import { GMAIL_INBOX, GMAIL_SERVICE } from "../service.ts";

export type EmailItem = ListedEmail & { receivedAt: Date };

/** Um e-mail que chegou na caixa de entrada. */
export const emailReceived: ExternalTranslator<"email-received", EmailItem> = {
  type: "email-received",
  translate: ({ receivedAt, ...email }, now) => ({
    kind: "external",
    service: GMAIL_SERVICE,
    type: "email-received",
    channel: GMAIL_INBOX,
    key: email.email,
    at: receivedAt,
    now,
    taskId: null,
    data: email,
  }),
};
