import type { ActionCatalog } from "../action-catalog";
import type { TaskActionMap } from "./task-actions";

/**
 * O que a IA pode pedir de pendências. O título não está aqui: é o próprio texto do pedido, que o
 * app já tem. No prazo, a IA só copia o trecho; quem calcula a data é o app.
 */
export const taskCatalog: ActionCatalog<keyof TaskActionMap> = [
  {
    name: "createTask",
    description:
      "Registrar algo que a pessoa ainda vai fazer, pagar ou receber. Use também quando houver dúvida. Não use para perguntas, pedidos para apagar ou cumprimentos.",
    behavior: "card",
    parameters: {
      dueText: {
        type: "text",
        description: "O trecho do pedido que diz quando fazer. Deixe vazio se ele não disser.",
        required: false,
      },
      amount: {
        type: "number",
        description: "O valor em reais a pagar ou a receber que a pessoa disse. Nunca invente.",
        required: false,
      },
      direction: {
        type: "choice",
        options: ["expense", "income"],
        description: "Só quando houver valor: expense para pagar, income para receber.",
        required: false,
      },
    },
  },
];
