import { z } from "zod";
import {
  type BlockResult,
  type BlockRun,
  type DeliveredField,
  defineOutput,
  failed,
  finished,
} from "../../../kernel/block.ts";
import type { ActionDescription } from "../../../kernel/description.ts";
import type { FlowField } from "../../../model/data.ts";
import { perItem } from "../../../model/per-item.ts";
import {
  fieldNeededBy,
  isEmptyText,
  resolveValue,
  valueSourceSchema,
} from "../../../model/value-source.ts";
import type { EmailFailure } from "../../../ports/email.ts";

const operationSchema = z.enum(["search", "read"]);
export type GmailOperation = z.output<typeof operationSchema>;

const settingsSchema = z.object({
  /** `null` enquanto a pessoa não escolheu. */
  operation: operationSchema.nullable(),
  /* Os filtros da busca; `null` não filtra. */
  from: z.string().nullable(),
  subject: z.string().nullable(),
  words: z.string().nullable(),
  days: z.number().int().min(1).max(30),
  /** Só ao ler: qual e-mail. */
  email: valueSourceSchema.nullable(),
  /** Para agir a cada item de uma lista. */
  list: z.string().nullable().optional(),
});
export type GmailActionSettings = z.output<typeof settingsSchema>;

const FAILURES = {
  "email-not-found": "email-not-found",
  "not-allowed": "email-not-allowed",
  "not-connected": "email-not-connected",
} as const;

const failedBy = (failure: EmailFailure) => failed(FAILURES[failure]);

/** As colunas de cada item, vazias: só o formato. */
const EMPTY_ITEM = {
  email: null,
  de: null,
  assunto: null,
  trecho: null,
  dia: null,
  hora: null,
  link: null,
};

function neededFields({ operation, email, list = null }: GmailActionSettings): FlowField[] {
  if (operation !== "read") return [];
  return list === null ? fieldNeededBy(email, "text") : [{ name: list, kind: "list" }];
}

function delivers({ operation, list = null }: GmailActionSettings): DeliveredField[] {
  if (operation === "search") {
    return [
      { name: "emails", kind: "list", example: [EMPTY_ITEM] },
      { name: "total", kind: "number", example: null },
    ];
  }
  if (operation === null || list !== null) return [];
  return ["de", "assunto", "texto", "link"].map((name) => ({ name, kind: "text", example: null }));
}

async function read({ settings, input, tools }: BlockRun<GmailActionSettings>) {
  const email = resolveValue(settings.email, input);
  if (typeof email !== "string" || email === "") return failed("email-not-found");
  const found = await tools.email.read(email);
  return typeof found === "string" ? failedBy(found) : finished({ ...input, ...found });
}

const ACTIONS: ActionDescription[] = [
  {
    operation: "search",
    title: "Buscar e-mails",
    purpose: "Traz a lista `emails` (email, de, assunto, trecho, dia, hora, link).",
    params: [
      { name: "from", label: "De quem", kind: "plain" },
      { name: "subject", label: "Assunto contém", kind: "plain" },
      { name: "words", label: "Palavras", kind: "plain" },
      {
        name: "days",
        label: "Dos últimos",
        kind: "choice",
        options: { "1": "1 dia", "7": "7 dias", "30": "30 dias" },
        isNumeric: true,
      },
    ],
  },
  {
    operation: "read",
    title: "Ler um e-mail",
    purpose: "Lê o texto de um e-mail.",
    listKey: "list",
    fills: { email: "email" },
    params: [
      {
        name: "email",
        label: "Qual e-mail",
        kind: "text-value",
        required: true,
        example: "{email}",
      },
    ],
  },
];

/** Action: busca e lê e-mails. */
export const gmailAction = defineOutput({
  type: "gmail-action",
  family: "output",
  isOutside: true,
  settings: settingsSchema,
  initialSettings: {
    operation: null,
    from: null,
    subject: null,
    words: null,
    days: 7,
    email: null,
  },
  needsTask: false,
  actions: ACTIONS,
  reads: () => true,
  touchesMoney: () => false,
  isMissingText: ({ operation, email }) =>
    operation === null || (operation === "read" && isEmptyText(email)),
  needs: neededFields,
  delivers,
  async run(context): Promise<BlockResult> {
    const { settings, input, tools } = context;
    if (settings.operation === "read") return perItem(context, settings.list ?? null, read);
    const { from, subject, words, days } = settings;
    const emails = await tools.email.search({ from, subject, words, days });
    if (typeof emails === "string") return failedBy(emails);
    return finished({ ...input, emails, total: emails.length });
  },
});
