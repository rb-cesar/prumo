/* Separa o código em pedaços com cor. Só para mostrar: quem entende o código é o motor. */

export type CodeKind = "comment" | "string" | "number" | "keyword" | "argument" | "plain";
export type CodePiece = { text: string; kind: CodeKind };

const PIECES = new RegExp(
  [
    /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)/,
    /(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)/,
    /(?<number>\b\d+(?:\.\d+)?\b)/,
    /(?<word>[A-Za-z_$][\w$]*)/,
    /(?<rest>[^A-Za-z_$\d"'`/]+|[\s\S])/,
  ]
    .map((pattern) => pattern.source)
    .join("|"),
  "g",
);

const KEYWORDS = new Set(
  "function return const let var if else for while of in new true false null undefined typeof switch case break continue try catch throw".split(
    " ",
  ),
);

function kindOfWord(word: string, before: string, argumentNames: readonly string[]): CodeKind {
  if (KEYWORDS.has(word)) return "keyword";
  // Depois de um ponto é uma propriedade (`x.valor`), não o argumento; `...valor` é ele.
  const isProperty = /(^|[^.])\.$/.test(before);
  return argumentNames.includes(word) && !isProperty ? "argument" : "plain";
}

export function colorCode(code: string, argumentNames: readonly string[]): CodePiece[] {
  return [...code.matchAll(PIECES)].map((match) => {
    const [text] = match;
    const { comment, string, number, word } = match.groups ?? {};
    if (comment !== undefined) return { text, kind: "comment" };
    if (string !== undefined) return { text, kind: "string" };
    if (number !== undefined) return { text, kind: "number" };
    if (word === undefined) return { text, kind: "plain" };
    const before = code.slice(Math.max(0, match.index - 2), match.index);
    return { text, kind: kindOfWord(word, before, argumentNames) };
  });
}

/** As linhas fixas de cima: a função e, ao lado de cada dado, um exemplo do que chega. */
export function signatureOf(
  argumentNames: readonly string[],
  sampleInput: Readonly<Record<string, unknown>>,
): string {
  if (argumentNames.length === 0) return "function tratar() {";
  const width = Math.max(...argumentNames.map((name) => name.length)) + 1;
  const lines = argumentNames.map((name, index) => {
    const isLast = index === argumentNames.length - 1;
    const field = `${name}${isLast ? "" : ","}`.padEnd(width);
    return `  ${field} // ${JSON.stringify(sampleInput[name] ?? null)}`;
  });
  return `function tratar({\n${lines.join("\n")}\n}) {`;
}
