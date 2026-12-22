/* O que a tela diz quando um pedido sobre fluxos é recusado ou quando falta algo no diagrama. */

import type { FlowRefusal } from "@/controllers/flow.controller";

export const FLOW_REFUSAL_TEXTS: Record<FlowRefusal, string> = {
  "no-input": "Falta uma entrada: de onde vêm os dados?",
  "no-output": "Falta uma saída: para onde vai o resultado?",
  "loose-block": "Há um bloco solto. Ligue ou apague.",
  "missing-text": "Falta escrever um texto, em amarelo no diagrama.",
  "needs-task": "Mudar o prazo precisa de uma tarefa, e o relógio não traz nenhuma.",
  "missing-data": "Um bloco espera um dado que não chega até ele.",
  "script-incomplete": "O script ainda não entrega tudo o que o próximo bloco espera.",
  "same-block": "Um bloco não se liga a ele mesmo.",
  "input-starts-flow": "Uma entrada começa o fluxo, então nada se liga a ela.",
  "output-ends-path": "Uma saída termina o caminho.",
  "flow-would-loop": "Essa ligação faria o fluxo girar sem parar.",
  "name-required": "Dê um nome ao fluxo.",
  "invalid-time": "Horário inválido.",
  "invalid-amount": "Valor inválido.",
  "flow-not-found": "Este fluxo não existe mais.",
  "notices-not-allowed": "O celular não deixou o Prumo avisar. Libere os avisos nos ajustes dele.",
  "step-not-found": "Este passo não existe mais.",
  "step-not-waiting": "Este passo já foi resolvido.",
};
