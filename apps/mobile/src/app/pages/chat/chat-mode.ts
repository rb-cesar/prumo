import type { ChatMode } from "@prumo/shared/schemas/chat.schema";

/** As duas etapas de verdade, na ordem: entender a frase (a IA) e agir sobre ela (o Prumo). */
export const MODE_STEPS: Record<ChatMode, [string, string]> = {
  create: ["Entendendo o pedido", "Montando os cartões para conferir"],
  find: ["Entendendo o pedido", "Procurando tarefas e milestones"],
  edit: ["Entendendo o pedido", "Procurando o que mudar"],
  delete: ["Entendendo o pedido", "Procurando o que excluir"],
};
