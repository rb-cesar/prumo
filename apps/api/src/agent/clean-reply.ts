/*
 * Tira da resposta as marcas internas do modelo, enquanto ela chega e nas conversas já guardadas: assim
 * nada disso aparece na tela nem volta para o modelo como exemplo. As marcas de reação também saem do
 * texto, e viram a parte `data-emotions` da mensagem.
 */

import { visibleSoFar, withoutReasoning } from "@prumo/shared/helpers/reasoning-marks";
import type { StreamTextTransform, TextStreamPart, ToolSet, UIMessage, UIMessageChunk } from "ai";
import { beforeCue, type ReactionName, reactionsIn, withoutCues } from "yuna-character";

type Text = { received: string; sent: string; reactions: number };

/** O que falta mandar para a tela ter `shown`. */
function missing(shown: string, sent: string): string {
  if (shown.startsWith(sent)) return shown.slice(sent.length);
  return shown === sent.trimEnd() ? "" : shown;
}

/** `report` recebe cada reação nova, na ordem em que a IA a escreveu. */
export function cleanReply<Tools extends ToolSet>(
  report: (reaction: ReactionName) => void = () => {},
): StreamTextTransform<Tools> {
  return () => {
    const texts = new Map<string, Text>();
    const textOf = (id: string) => texts.get(id) ?? { received: "", sent: "", reactions: 0 };

    const notice = (text: Text, visible: string) => {
      const reactions = reactionsIn(visible);
      for (const reaction of reactions.slice(text.reactions)) report(reaction);
      text.reactions = reactions.length;
    };

    return new TransformStream<TextStreamPart<Tools>, TextStreamPart<Tools>>({
      transform(part, controller) {
        if (part.type === "text-delta") {
          const text = textOf(part.id);
          text.received += part.text;
          const visible = visibleSoFar(text.received);
          notice(text, visible);
          const more = missing(withoutCues(beforeCue(visible)).trimStart(), text.sent);
          text.sent += more;
          texts.set(part.id, text);
          if (more !== "") controller.enqueue({ ...part, text: more });
          return;
        }
        if (part.type === "text-end") {
          const text = textOf(part.id);
          const whole = withoutReasoning(text.received);
          notice(text, whole);
          const rest = missing(withoutCues(whole).trim(), text.sent);
          if (rest !== "") controller.enqueue({ type: "text-delta", id: part.id, text: rest });
        }
        controller.enqueue(part);
      },
    });
  };
}

/**
 * Põe na mensagem as reações que já apareceram. A parte tem sempre o mesmo id: cada envio atualiza a
 * lista no lugar.
 */
export function announceReactions(reactions: readonly ReactionName[]) {
  const id = crypto.randomUUID();
  let announced = 0;
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform(chunk, controller) {
      if (reactions.length > announced) {
        announced = reactions.length;
        controller.enqueue({ type: "data-emotions", id, data: [...reactions] });
      }
      controller.enqueue(chunk);
    },
  });
}

/** As respostas guardadas antes da limpeza também vão limpas para o modelo. */
export function cleanHistory(messages: readonly UIMessage[]): UIMessage[] {
  return messages.map((message) => {
    if (message.role !== "assistant") return message;
    return {
      ...message,
      parts: message.parts.map((part) =>
        part.type === "text" ? { ...part, text: withoutReasoning(part.text) } : part,
      ),
    };
  });
}
