/*
 * Quem escreve o plano de uma automação. É uma chamada à parte: o guia das ações é grande e só vai
 * aqui, não em toda mensagem. Lê a conversa como a pessoa a escreveu e devolve o plano inteiro.
 */

import { generateText, type LanguageModel, tool, type UIMessage } from "ai";
import { flowPlanSchema, planGuide } from "trama-engine";

/** O plano que o conferidor não aceitou, e por quê. */
export type Refused = { plan: unknown; problems: string[] };

/** `undefined` quando o modelo não escreveu plano nenhum. */
export type WritePlan = (refused?: Refused) => Promise<unknown>;

/** O bastante para um pedido e as respostas às perguntas sobre ele. */
const MESSAGES_READ = 8;

function transcriptOf(messages: readonly UIMessage[]): string {
  return messages
    .slice(-MESSAGES_READ)
    .flatMap(({ role, parts }) => {
      const text = parts.flatMap((part) => (part.type === "text" ? part.text : [])).join(" ");
      return text.trim() === "" ? [] : [`${role === "user" ? "Pessoa" : "Yuna"}: ${text}`];
    })
    .join("\n");
}

/** O último plano desta conversa, aceito ou não: é sobre ele que vem uma mudança ou uma resposta. */
function previousPlanOf(messages: readonly UIMessage[]): unknown {
  const parts = messages.flatMap((message) => message.parts);
  const last = parts.findLast((part) => part.type === "tool-propose_automation");
  return (last as { output?: { plan?: unknown } } | undefined)?.output?.plan;
}

export function planWriterOf(
  model: LanguageModel,
  messages: readonly UIMessage[],
  today: string,
): WritePlan {
  const instructions = [
    `Você escreve o plano de uma automação chamando write_plan. Hoje é ${today}.`,
    "Monte o pedido mais recente da pessoa. Se ele muda ou completa o plano anterior, devolva o plano inteiro já mudado; se for outra automação, ignore o anterior.",
    planGuide(),
  ].join("\n");

  return async (refused) => {
    const previous = refused?.plan ?? previousPlanOf(messages);
    const content = [
      transcriptOf(messages),
      ...(previous ? [`Plano anterior: ${JSON.stringify(previous)}`] : []),
      ...(refused
        ? [
            `Ele foi recusado: ${refused.problems.join(" ")}`,
            "Corrija só o que foi erro seu. O que a pessoa não disse continua de fora.",
          ]
        : []),
    ].join("\n");
    const { toolCalls } = await generateText({
      model,
      instructions,
      messages: [{ role: "user", content }],
      tools: {
        write_plan: tool({ description: "Entrega o plano.", inputSchema: flowPlanSchema }),
      },
      toolChoice: "required",
    });
    return toolCalls[0]?.input;
  };
}
