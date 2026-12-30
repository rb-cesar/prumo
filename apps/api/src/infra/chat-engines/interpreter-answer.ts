/* O contrato com o modelo hospedado: o desenho que se pede e a conversão para o contrato do app. */

import { addDays } from "@prumo/shared/helpers/iso-date";
import {
  type ChatChanges,
  type ChatMode,
  type ChatTarget,
  type ChatUnderstanding,
  chatUnderstandingSchema,
} from "@prumo/shared/schemas/chat.schema";
import { type PlanDraft, parsePlanDraft } from "../../schemas/plan-draft.schema.ts";
import { AnswerFormat } from "./answer-format.ts";

const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });

const object = (properties: object, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});

const text = { type: "string" };
const days = nullable({ type: "integer" });
const amount = nullable({ type: "number" });
const time = nullable({ type: "string", pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" });
const direction = nullable({ type: "string", enum: ["expense", "income"] });

const target = object({
  type: nullable({ type: "string", enum: ["task", "milestone"] }),
  name: text,
  days,
  status: nullable({ type: "string", enum: ["open", "done", "late"] }),
  amount,
});

const changes = object(
  {
    title: text,
    days,
    time,
    amount,
    direction,
    done: { type: "boolean" },
    priority: { type: "string", enum: ["high", "medium", "low"] },
    milestone: nullable(text),
  },
  [],
);

const item = (action: string, properties: object) =>
  object({ sourceText: text, action: { type: "string", enum: [action] }, ...properties });

/** JSON Schema da resposta. */
export function interpreterAnswerSchema(envelopeNames: string[]): object {
  const envelopeName =
    envelopeNames.length > 0 ? nullable({ type: "string", enum: envelopeNames }) : { type: "null" };
  const items = [
    item("createExpense", { description: text, amount, envelopeName }),
    item("createTask", {
      description: text,
      amount,
      days,
      time,
      direction,
      done: { type: "boolean" },
    }),
    item("find", { target }),
    item("update", { target, changes }),
    item("delete", { target }),
    item("unsupported", {}),
  ];
  return object({ items: { type: "array", minItems: 1, maxItems: 6, items: { anyOf: items } } });
}

const SAYS_MIDNIGHT = /meia[- ]noite|\b00?(:00|h)/i;

/** O modelo preenche "00:00" quando a frase não disse hora nenhuma. */
function withoutMadeUpMidnight(item: PlanDraft["items"][number]) {
  const isMadeUp =
    item.action === "createTask" && item.time === "00:00" && !SAYS_MIDNIGHT.test(item.sourceText);
  return isMadeUp ? { ...item, time: null } : item;
}

const LOOKUP_MODES = { find: "find", update: "edit", delete: "delete" } as const;

type ModelItem = { action?: unknown; target?: unknown; changes?: unknown };
type Fields = Record<string, unknown>;

const fieldsOf = (value: unknown): Fields =>
  typeof value === "object" && value !== null ? (value as Fields) : {};

const dateOf = (dayCount: unknown, today: string) =>
  typeof dayCount === "number" && Number.isInteger(dayCount) && Math.abs(dayCount) <= 3660
    ? addDays(today, dayCount)
    : null;

const centsOf = (reais: unknown) =>
  typeof reais === "number" && reais > 0 ? Math.round(reais * 100) : null;

function targetOf(value: unknown, today: string): ChatTarget | Fields {
  const { type = null, name = "", days: dayCount, status = null, amount: reais } = fieldsOf(value);
  return { type, name, status, date: dateOf(dayCount, today), amountInCents: centsOf(reais) };
}

/** Campo ausente fica como está; `null` tira. */
function changesOf(value: unknown, today: string): ChatChanges | Fields {
  const { days: dayCount, time: dueTime, amount: reais, ...rest } = fieldsOf(value);
  const kept = Object.fromEntries(
    Object.entries(rest).filter(
      ([key, field]) => field !== "" && (field !== null || key === "milestone"),
    ),
  );
  return {
    ...kept,
    ...(dayCount !== undefined && { dueDate: dateOf(dayCount, today) }),
    ...(dueTime !== undefined && { dueTime }),
    ...(reais !== undefined && { amountInCents: centsOf(reais) }),
  };
}

export type InterpreterAnswer = {
  text: string;
  mode: ChatMode;
  today: string;
  envelopeNames: string[];
};

/**
 * Lê a resposta. Achar, mudar e apagar valem um por frase: fica o primeiro. Fora do desenho, ou em
 * desacordo com a tela escolhida, `null`.
 */
export function readInterpreterAnswer({
  text: answer,
  mode,
  today,
  envelopeNames,
}: InterpreterAnswer): ChatUnderstanding | null {
  let items: ModelItem[];
  try {
    items = (JSON.parse(answer) as { items: ModelItem[] }).items.map(fieldsOf);
  } catch {
    return null;
  }
  const lookup = items.find((found) => String(found.action) in LOOKUP_MODES);
  if (lookup !== undefined) {
    const understood = chatUnderstandingSchema.safeParse({
      kind: "lookup",
      // A aba escolhida vale mais que o verbo; em "criar", vale o verbo.
      mode: mode === "create" ? LOOKUP_MODES[lookup.action as keyof typeof LOOKUP_MODES] : mode,
      target: targetOf(lookup.target, today),
      changes: changesOf(lookup.changes, today),
    });
    return understood.success ? understood.data : null;
  }
  if (mode !== "create") return null;
  const draft = parsePlanDraft(new AnswerFormat(envelopeNames).read(answer));
  return draft === null ? null : { kind: "create", items: draft.items.map(withoutMadeUpMidnight) };
}
