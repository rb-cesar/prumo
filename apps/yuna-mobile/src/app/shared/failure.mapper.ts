/* O que dizer quando um toque não deu certo. */

const TEXTS: Record<string, string> = {
  "api-unavailable": "Não foi possível falar com o servidor. Confira a internet e tente de novo.",
  "task-not-found": "Essa tarefa não existe mais.",
  "milestone-not-found": "Esse milestone não existe mais.",
  "title-required": "Escreva um nome.",
  "invalid-date": "A data não parece certa.",
  "invalid-time": "O horário não parece certo.",
  "time-needs-due-date": "Escolha um prazo para usar o horário.",
  "calendar-needs-due-date": "Escolha um prazo para pôr na agenda.",
  "routine-window-backwards": "O fim não pode ser antes do começo.",
  "calendar-not-connected": "Conecte a Agenda no Perfil para criar o evento.",
  "invalid-amount": "O valor não parece certo. Use um formato como 45,90.",
  "microphone-unavailable": "Não consegui usar o microfone. Confira a permissão do app.",
  "nothing-heard": "Não ouvi nada. Tente de novo.",
  "voice-unavailable": "A transcrição não está disponível agora.",
  "audio-too-long": "O áudio ficou longo demais. Grave um trecho menor.",
  "flow-not-found": "Esse fluxo não existe mais.",
  "plan-outdated": "Algo do plano mudou. Peça de novo para a Yuna.",
  "name-required": "Escreva um nome.",
  "no-input": "Falta escolher quando o fluxo começa.",
  "no-output": "Falta um passo que faça alguma coisa.",
  "loose-block": "Este passo está solto: nada chega até ele.",
  "missing-choice": "Falta escolher alguma coisa neste passo.",
  "missing-text": "Falta preencher alguma coisa neste passo.",
  "missing-data": "Este passo usa um dado que não chega até ele.",
  "script-incomplete": "O código ainda não entrega o que os próximos passos pedem.",
  "needs-task": "Este passo mexe na tarefa do fluxo, mas o começo não traz tarefa.",
  "invalid-field-name": "Um nome de dado no código não vale.",
  "unknown-block": "O app e o servidor estão em versões diferentes.",
  "github-token-required": "Cole a chave do GitHub.",
  "github-token-refused": "O GitHub recusou essa chave.",
  "calendar-unavailable": "O servidor ainda não tem as credenciais do Google.",
};

function toText(reason: string): string {
  return TEXTS[reason] ?? "Não foi possível concluir o pedido. Tente de novo.";
}

export const failureMapper = { toText };
