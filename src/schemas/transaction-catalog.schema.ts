import type { Catalog } from "./_catalog.base";

/**
 * O que a IA pode pedir de gastos. O nome é o que o modelo do chat aprendeu; o `ChatService` grava cada
 * gasto confirmado como uma tarefa já paga.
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
