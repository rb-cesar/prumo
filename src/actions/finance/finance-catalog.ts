import type { ActionCatalog } from "../action-catalog";
import type { FinanceActionMap } from "./finance-actions";

/**
 * O que a IA pode pedir de finanças. `createExpenses` fica de fora: é como o app grava de uma vez
 * os gastos que a pessoa confirmou.
 */
export const financeCatalog: ActionCatalog<keyof FinanceActionMap> = [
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
