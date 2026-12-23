import type { ChatMode } from "@prumo/shared/schemas/chat.schema";

export const MODE_OPTIONS: Array<{ value: ChatMode; label: string }> = [
  { value: "create", label: "Criar" },
  { value: "find", label: "Pesquisar" },
  { value: "edit", label: "Editar" },
  { value: "delete", label: "Excluir" },
];

export const MODE_PLACEHOLDERS: Record<ChatMode, string> = {
  create: "Escreva o que você gastou ou precisa fazer",
  find: "O que você quer encontrar?",
  edit: "Qual tarefa ou milestone?",
  delete: "O que você quer excluir?",
};

/** As duas etapas de verdade, na ordem: entender a frase (a IA) e agir sobre ela (o Prumo). */
export const MODE_STEPS: Record<ChatMode, [string, string]> = {
  create: ["Entendendo o pedido", "Montando os cartões para conferir"],
  find: ["Entendendo o pedido", "Procurando tarefas e milestones"],
  edit: ["Entendendo o pedido", "Procurando o que mudar"],
  delete: ["Entendendo o pedido", "Procurando o que excluir"],
};
