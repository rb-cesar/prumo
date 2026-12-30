/* A ação num serviço de fora, pedida na hora: como se chama e o que se diz antes e depois de apagar. */

import type { UIMessage } from "ai";
import { actionById } from "trama-engine/editor";

export type ServiceInput = { action?: string; params?: Record<string, unknown> };

/** Um item que uma busca devolveu, com os nomes que os serviços usam. */
type Found = Record<string, unknown>;

/** O que aponta o item nos pedidos, e como uma busca o devolve. */
const POINTERS = [
  { param: "event", field: "evento", nameOf: (item: Found) => `${item.titulo} (${item.dia})` },
  { param: "file", field: "arquivo_id", nameOf: (item: Found) => String(item.arquivo) },
  { param: "row", field: "linha", nameOf: (item: Found) => rowText(item) },
] as const;

const rowText = ({ linha, ...cells }: Found) =>
  `Linha ${linha}: ${Object.values(cells).join(" · ")}`;

export const serviceTitle = (input: ServiceInput | undefined): string =>
  actionById(input?.action ?? "")?.title ?? "Usar um serviço";

/** Os itens que apareceram nas buscas desta conversa, do mais antigo ao mais novo. */
function foundIn(messages: readonly UIMessage[]): Found[] {
  return messages
    .flatMap((message) => message.parts)
    .flatMap((part) => {
      if (part.type !== "tool-use_service") return [];
      const { output } = part as { output?: { result?: Found } };
      const result = output?.result ?? {};
      const listed = Object.values(result).filter(Array.isArray).flat() as Found[];
      return [result, ...listed];
    });
}

/** O nome do que vai ser apagado, para a pessoa saber antes de dizer que sim. */
export function targetName(input: ServiceInput | undefined, messages: readonly UIMessage[]) {
  const params = input?.params ?? {};
  const pointer = POINTERS.find(({ param }) => params[param] !== undefined);
  // Sem item, o que se apaga é a planilha inteira, já dita pelo nome.
  if (!pointer) return String(params.spreadsheet ?? "Item");
  const written = String(params[pointer.param]);
  const item = foundIn(messages).findLast((found) => String(found[pointer.field]) === written);
  return item ? pointer.nameOf(item) : `Item que não apareceu na conversa: ${written}`;
}
