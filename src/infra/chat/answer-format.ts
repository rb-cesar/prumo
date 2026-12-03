const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });

const toCents = (amountInReais: unknown) =>
  typeof amountInReais === "number" && amountInReais > 0 ? Math.round(amountInReais * 100) : null;

/** Um item como o modelo o escreve. Os campos que não valem para a ação vêm vazios. */
type ModelItem = {
  action?: unknown;
  sourceText?: unknown;
  description?: unknown;
  amount?: unknown;
  envelopeName?: unknown;
  days?: unknown;
  time?: unknown;
  direction?: unknown;
  done?: unknown;
};

/** Em cada ação, só os campos dela: o resto do que o modelo escreveu não entra no contrato. */
function toContractItem(item: ModelItem): unknown {
  const { action, sourceText } = item;
  if (action === "createExpense") {
    return {
      action,
      sourceText,
      description: item.description,
      amountInCents: toCents(item.amount),
      envelopeName: item.envelopeName ?? null,
    };
  }
  if (action === "createTask") {
    return {
      action,
      sourceText,
      title: item.description ?? "",
      days: item.days ?? null,
      time: item.time ?? null,
      done: item.done === true,
      amountInCents: toCents(item.amount),
      direction: item.direction ?? null,
    };
  }
  return { action, sourceText };
}

/** O formato da resposta do modelo: o desenho que a trava e a conversão dela para o contrato. */
export class AnswerFormat {
  private readonly envelopeNames: string[];

  constructor(envelopeNames: string[]) {
    this.envelopeNames = envelopeNames;
  }

  /** JSON Schema que trava o desenho da resposta. A prova do experimento usa o mesmo. */
  toSchema() {
    const { envelopeNames } = this;
    const hasEnvelopes = envelopeNames.length > 0;
    return {
      type: "object",
      properties: {
        items: {
          type: "array",
          minItems: 1,
          maxItems: 6,
          items: {
            type: "object",
            properties: {
              sourceText: { type: "string" },
              action: { enum: ["createExpense", "createTask", "unsupported"] },
              description: { type: "string" },
              amount: nullable({ type: "number" }),
              envelopeName: hasEnvelopes ? nullable({ enum: envelopeNames }) : { type: "null" },
              days: nullable({ type: "integer" }),
              time: nullable({ type: "string", pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" }),
              direction: nullable({ enum: ["expense", "income"] }),
              done: nullable({ type: "boolean" }),
            },
            required: [
              "sourceText",
              "action",
              "description",
              "amount",
              "envelopeName",
              "days",
              "time",
              "direction",
              "done",
            ],
          },
        },
      },
      required: ["items"],
    };
  }

  /** O modelo responde em reais; o contrato é em centavos. `null` quando nem dá para ler. */
  read(modelText: string): unknown {
    try {
      const answer: { items: ModelItem[] } = JSON.parse(modelText);
      return { items: answer.items.map(toContractItem) };
    } catch {
      return null;
    }
  }
}
