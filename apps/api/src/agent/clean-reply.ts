/*
 * Tira da resposta as marcas internas do modelo, enquanto ela chega e nas conversas já guardadas: assim
 * nada disso aparece na tela nem volta para o modelo como exemplo.
 */

import { visibleSoFar, withoutReasoning } from "@prumo/shared/helpers/reasoning-marks";
import type { StreamTextTransform, TextStreamPart, ToolSet, UIMessage } from "ai";

type Text = { received: string; sent: string };

/** O que falta mandar para a tela ter `shown`. */
function missing(shown: string, sent: string): string {
  if (shown.startsWith(sent)) return shown.slice(sent.length);
  return shown === sent.trimEnd() ? "" : shown;
}

export function cleanReply<Tools extends ToolSet>(): StreamTextTransform<Tools> {
  return () => {
    const texts = new Map<string, Text>();

    return new TransformStream<TextStreamPart<Tools>, TextStreamPart<Tools>>({
      transform(part, controller) {
        if (part.type === "text-delta") {
          const text = texts.get(part.id) ?? { received: "", sent: "" };
          text.received += part.text;
          const more = missing(visibleSoFar(text.received), text.sent);
          text.sent += more;
          texts.set(part.id, text);
          if (more !== "") controller.enqueue({ ...part, text: more });
          return;
        }
        if (part.type === "text-end") {
          const text = texts.get(part.id) ?? { received: "", sent: "" };
          const rest = missing(withoutReasoning(text.received), text.sent);
          if (rest !== "") controller.enqueue({ type: "text-delta", id: part.id, text: rest });
        }
        controller.enqueue(part);
      },
    });
  };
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
