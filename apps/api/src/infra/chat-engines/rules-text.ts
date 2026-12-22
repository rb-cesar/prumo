/** As palavras e os ajustes de texto que as peças do motor de regras dividem. */

/** Mesmo tamanho do texto original, então uma posição vale nos dois. */
export function plain(text: string): string {
  return Array.from(text, (character) => (character.normalize("NFD")[0] ?? "").toLowerCase()).join(
    "",
  );
}

export const SPENDING_VERB =
  /\b(acabei de (?:pagar|comprar|gastar|almocar|jantar|abastecer)|paguei|gastei|comprei|almocei|jantei|lanchei|abasteci|assinei|torrei|peguei|custou|deu)\b/;

/** Entrada, tarefa, meta, correção ou pergunta: nada disso o motor provisório faz. */
export const OTHER_INTENT =
  /\b(recebi|receber|caiu|entrou|vendi|me pagou|me deve|preciso|tenho que|tenho de|lembr\w+|vence|vou|guard\w+|meta|juntar|apag\w+|exclu\w+|quanto|na verdade|corrig\w+|tira|muda|troca)\b/;

/** Só o que é claramente "a fazer": o motor de regras não adivinha tarefas. */
export const TASK_INTENT = /\b(preciso|tenho que|tenho de)\b/;

export const LOOSE_WORDS = new Set(
  "no na nos nas num numa em com de do da dos das um uma o a os as pelo pela por e ja la".split(
    " ",
  ),
);

/** Troca o trecho por espaços, sem mudar o tamanho do texto. */
export function blank(text: string, pattern: RegExp): string {
  return text.replace(pattern, (found) => " ".repeat(found.length));
}
