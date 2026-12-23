import { z } from "zod";
import { defineTreatment } from "../../kernel/block.ts";
import { FIELDS, type FlowData, type FlowField } from "../../model/data.ts";
import { dayOf } from "../../model/moments.ts";

const conditionTestSchema = z.enum([
  "has-due-date",
  "due-today",
  "overdue",
  "has-money",
  "above-amount",
  "high-priority",
]);
export type ConditionTest = z.output<typeof conditionTestSchema>;

const settingsSchema = z.object({
  test: conditionTestSchema,
  /** Só conta em `above-amount`. */
  amountInCents: z.number().int("invalid-amount").nonnegative("invalid-amount"),
});

const FIELD_BY_TEST: Record<ConditionTest, FlowField> = {
  "has-due-date": FIELDS.dueDate,
  "due-today": FIELDS.dueDate,
  overdue: FIELDS.dueDate,
  "has-money": FIELDS.amount,
  "above-amount": FIELDS.amount,
  "high-priority": FIELDS.priority,
};

/** O dado que não veio responde "não". */
function answer(
  { test, amountInCents }: z.output<typeof settingsSchema>,
  data: FlowData,
  today: string,
): boolean {
  const { prazo, valor, prioridade } = data;
  const dueDate = typeof prazo === "string" && prazo !== "" ? prazo : null;
  const amount = typeof valor === "number" ? valor : 0;
  const answers: Record<ConditionTest, boolean> = {
    "has-due-date": dueDate !== null,
    "due-today": dueDate === today,
    overdue: dueDate !== null && dueDate < today,
    "has-money": amount > 0,
    "above-amount": Math.round(amount * 100) > amountInCents,
    "high-priority": prioridade === "alta",
  };
  return answers[test];
}

/** Tratamento: "Sim ou não?". Escolhe por qual dos dois lados o caminho segue. */
export const conditionBlock = defineTreatment({
  type: "condition",
  family: "treatment",
  settings: settingsSchema,
  initialSettings: { test: "has-due-date", amountInCents: 10000 },
  ports: ["yes", "no"],
  needs: ({ test }) => [FIELD_BY_TEST[test]],
  async run({ settings, input, tools }) {
    const isYes = answer(settings, input, dayOf(tools.now(), tools.timeZone));
    return { kind: "continue", port: isYes ? "yes" : "no", output: input };
  },
});
