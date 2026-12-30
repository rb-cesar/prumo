/* O que a tela diz quando um pedido sobre fluxos é recusado ou quando falta algo no diagrama. */

import type { FlowRefusal } from "@prumo/shared/schemas/flow.schema";
import type { FlowFieldKind, FlowFieldMismatch, FlowProblem } from "trama-engine/editor";
import { failureMapper } from "./failure.mapper";

/** Por que um pedido não deu certo: o fluxo não deixa, ou a API não respondeu. */
export type FlowFailure = FlowRefusal | "api-unavailable" | "invalid-access-key";

const REFUSAL_TEXTS: Record<FlowRefusal, string> = {
  "no-input": "Falta um Trigger: o que começa o fluxo?",
  "no-output": "Falta uma Action: o que o fluxo faz?",
  "loose-block": "Há um Node solto. Ligue ou apague.",
  "missing-text": "Falta preencher um campo, em amarelo no diagrama.",
  "missing-choice": "Falta escolher no Trigger.",
  "needs-task": "A Action pede a tarefa que chegou, e o Horário não traz nenhuma.",
  "missing-data": "Um Node espera um dado que não chega até ele.",
  "script-incomplete": "O código ainda não entrega tudo o que o próximo espera.",
  "invalid-field-name": "Nome de campo inválido: use letras, números e _.",
  "same-block": "Um Node não se liga a ele mesmo.",
  "input-starts-flow": "Um Trigger começa o fluxo, então nada se liga a ele.",
  "flow-would-loop": "Essa ligação faria o fluxo girar sem parar.",
  "name-required": "Dê um nome ao fluxo.",
  "invalid-time": "Horário inválido.",
  "invalid-amount": "Valor inválido.",
  "flow-not-found": "Este fluxo não existe mais.",
  "plan-outdated": "Algo do plano mudou. Peça de novo.",
  "unknown-block": "Atualize o app: ele está em uma versão diferente da do servidor.",
  "notices-not-allowed": "O celular não deixou o Prumo avisar. Libere os avisos nos ajustes dele.",
  "invalid-id": "Não foi possível criar o fluxo. Tente de novo.",
  "needs-event": "Este Trigger só começa quando a coisa acontece. Ligue o fluxo e espere.",
  "node-not-found": "Este Node não está mais no fluxo.",
  "step-not-found": "Este passo não existe mais.",
  "step-not-waiting": "Este passo já foi resolvido.",
};

export function flowFailureText(reason: FlowFailure): string {
  return reason in REFUSAL_TEXTS
    ? REFUSAL_TEXTS[reason as FlowRefusal]
    : failureMapper.toText(reason);
}

const KIND_NAMES: Record<FlowFieldKind, string> = {
  text: "texto",
  number: "número",
  date: "data",
  time: "hora",
  list: "lista",
};

function fieldText(title: string, { name, expected, arrives }: FlowFieldMismatch): string {
  if (arrives === null) return `“${title}” usa o campo “${name}”, que não chega até ele.`;
  return `“${title}” espera “${name}” como ${KIND_NAMES[expected]}, mas chega como ${KIND_NAMES[arrives]}.`;
}

/** Os nomes certos, para quem escreveu um que não existe. */
function arrivingText(arriving: readonly string[]): string {
  return arriving.length === 0 ? "Nada chega até ele." : `Chegam: ${arriving.join(", ")}.`;
}

/**
 * O que falta no diagrama. Quando é um campo, diz em qual Node, qual é e, se o nome não existe, os
 * que chegam de verdade.
 */
export function flowProblemText(
  { reason, fields = [] }: FlowProblem,
  title: string,
  arriving: readonly string[],
): string {
  if (fields.length === 0) return flowFailureText(reason);
  if (reason === "missing-data") {
    const sentences = fields.map((field) => fieldText(title, field));
    if (fields.some((field) => field.arrives === null)) sentences.push(arrivingText(arriving));
    return sentences.join(" ");
  }
  const names = fields.map((field) => `“${field.name}”`).join(", ");
  return `“${title}” precisa devolver ${names}, que o próximo usa.`;
}
