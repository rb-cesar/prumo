/* O que dizer quando um toque não deu certo. */

const TEXTS: Record<string, string> = {
  "api-unavailable": "Não foi possível falar com o servidor. Confira a internet e tente de novo.",
  "task-not-found": "Essa tarefa não existe mais.",
  "milestone-not-found": "Esse milestone não existe mais.",
  "envelope-not-found": "Esse envelope não existe mais.",
  "microphone-unavailable": "Sem acesso ao microfone. Libere a permissão do Prumo no celular.",
  "nothing-heard": "Não ouvi nada. Grave de novo.",
  "voice-unavailable": "O áudio não funciona neste servidor.",
};

function toText(reason: string): string {
  return TEXTS[reason] ?? "Não foi possível concluir o pedido. Tente de novo.";
}

export const failureMapper = { toText };
