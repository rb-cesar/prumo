import type { ActionCatalog } from "../action-catalog";
import type { TaskActionMap } from "./task-actions";

/**
 * O que a IA pode pedir de tarefas. O título não está aqui: é o próprio texto do pedido, que o
 * app já tem. No prazo, a IA só diz quantos dias a partir de hoje e a hora, em números; quem
 * calcula a data e decide o lugar é o app (`DueMoment`).
 */
export const taskCatalog: ActionCatalog<keyof TaskActionMap> = [
  {
    name: "createTask",
    description:
      "Registrar algo que a pessoa vai fazer, pagar ou receber, ou que ela já fez e quer anotar como feito. Use também quando houver dúvida. Não use para perguntas, pedidos para apagar ou cumprimentos.",
    behavior: "card",
    parameters: {
      days: {
        type: "number",
        description:
          "Quantos dias a partir de hoje: 0 é hoje, 1 é amanhã, 2 é depois de amanhã, -1 é ontem. Se o pedido só tiver a hora, use 0. Para algo que já aconteceu, é o dia em que aconteceu. Deixe vazio se ele não disser quando.",
        required: false,
      },
      time: {
        type: "text",
        description:
          "A hora, em 24 horas, no formato HH:MM, por exemplo 20:30. Deixe vazio se ele não disser.",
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
        description:
          "Só quando houver valor: expense para pagar, income para receber ou já recebido.",
        required: false,
      },
      done: {
        type: "boolean",
        description:
          "Verdadeiro quando a pessoa diz que já fez ou já recebeu: a tarefa nasce concluída. Falso quando ainda vai fazer.",
        required: false,
      },
    },
  },
];
