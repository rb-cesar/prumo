/* O que dizer quando um toque não deu certo. */

const TEXTS: Record<string, string> = {
  "api-unavailable": "Não foi possível falar com o servidor. Confira a internet e tente de novo.",
  "task-not-found": "Essa tarefa não existe mais.",
  "milestone-not-found": "Esse milestone não existe mais.",
  "title-required": "Escreva um nome.",
  "invalid-date": "A data não parece certa.",
  "invalid-time": "O horário não parece certo.",
  "time-needs-due-date": "Escolha um prazo para usar o horário.",
  "invalid-amount": "O valor não parece certo. Use um formato como 45,90.",
};

function toText(reason: string): string {
  return TEXTS[reason] ?? "Não foi possível concluir o pedido. Tente de novo.";
}

export const failureMapper = { toText };
