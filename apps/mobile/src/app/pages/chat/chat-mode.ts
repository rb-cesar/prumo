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

/** O que acontece com a frase, na ordem. A API responde de uma vez: a tela só acompanha. */
export const MODE_STEPS: Record<ChatMode, string[]> = {
  create: ["Lendo a frase", "Entendendo o pedido", "Montando os cartões para conferir"],
  find: ["Lendo a frase", "Procurando tarefas e milestones", "Montando os resultados"],
  edit: ["Lendo a frase", "Procurando o que mudar", "Montando os cartões"],
  delete: ["Lendo a frase", "Procurando o que excluir", "Montando os cartões"],
};
