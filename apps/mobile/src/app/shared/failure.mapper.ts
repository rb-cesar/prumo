/* O que dizer quando um toque não deu certo. */

const TEXTS: Record<string, string> = {
  "api-unavailable": "Não foi possível falar com o servidor. Confira a internet e tente de novo.",
  "task-not-found": "Essa tarefa não existe mais.",
  "transaction-not-found": "Esse lançamento não existe mais.",
  "envelope-not-found": "Esse envelope não existe mais.",
};

function toText(reason: string): string {
  return TEXTS[reason] ?? "Não foi possível concluir o pedido. Tente de novo.";
}

export const failureMapper = { toText };
