import type { Catalog } from "./_catalog.base";

/**
 * O que a IA pode pedir de lançamentos. Cada nome é um método do `TransactionService`. Gravar vários
 * de uma vez fica de fora: é como o app grava os gastos que a pessoa confirmou.
 */
export const transactionCatalog: Catalog<"createExpense"> = [
  {
    name: "createExpense",
    description: "Registrar um gasto que a pessoa já fez.",
    behavior: "card",
    parameters: {
      description: {
        type: "text",
        description: "O que foi pago, em poucas palavras.",
        required: true,
      },
      amount: {
        type: "number",
        description: "O valor em reais que a pessoa disse. Nunca invente.",
        required: true,
      },
      envelopeName: {
        type: "choice",
        options: "envelopeNames",
        description: "O envelope que mais combina com o gasto.",
        required: true,
      },
    },
  },
];
