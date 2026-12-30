/*
 * O Markdown que cabe num balão: negrito, itálico, código, título, lista e link. As marcas saem do texto
 * aqui, antes de ele ir para a tela, para nunca aparecerem enquanto a resposta é escrita.
 */

export type Style = "bold" | "italic" | "code";

export type Run = { text: string; styles: Style[] };

export type Block = { kind: "paragraph" | "heading" | "item"; marker: string; runs: Run[] };

export type Span = Run & { key: number; opacity: number };

export type ShownBlock = Omit<Block, "runs"> & { key: number; spans: Span[] };

/** Um trecho que ainda está surgindo, em posições do texto sem as marcas. */
export type Fading = { key: number; text: string; opacity: number };

const HEADING = /^#{1,6}\s+/;
const BULLET = /^\s*[-*+]\s+/;
const NUMBERED = /^\s*(\d{1,2})[.)]\s+/;
const LINK = /\[([^\]\n]+)\]\([^)\n]*\)/g;
/** Uma marca solta no fim é o começo de outra que ainda está chegando. */
const TRAILING_MARKS = /(\*+|`+)$/;

const STYLES: Record<string, Style> = { "**": "bold", "*": "italic", "`": "code" };

/** A marca que abre ou fecha um estilo nesta posição, ou `null`. */
function markAt(line: string, index: number, open: ReadonlySet<Style>): string | null {
  if (line[index] === "`") return "`";
  if (open.has("code")) return null;
  if (line.startsWith("**", index)) return "**";
  if (line[index] !== "*") return null;
  const before = line[index - 1] ?? " ";
  const after = line[index + 1] ?? " ";
  // Um asterisco entre espaços ou números é uma conta, não itálico.
  if (open.has("italic")) return /\s/.test(before) ? null : "*";
  return /[\s(“"]/.test(before) && !/\s/.test(after) ? "*" : null;
}

/** A linha cortada onde o estilo muda. Marca sem par vale até o fim: ela ainda está chegando. */
function runsOf(line: string): Run[] {
  const runs: Run[] = [];
  const open = new Set<Style>();
  let text = "";
  const flush = () => {
    if (text !== "") runs.push({ text, styles: [...open] });
    text = "";
  };
  for (let index = 0; index < line.length; index++) {
    const mark = markAt(line, index, open);
    if (mark === null) {
      text += line[index];
      continue;
    }
    flush();
    const style = STYLES[mark] as Style;
    if (!open.delete(style)) open.add(style);
    index += mark.length - 1;
  }
  flush();
  return runs;
}

function blockOf(line: string): Block {
  const numbered = NUMBERED.exec(line);
  if (HEADING.test(line)) {
    return { kind: "heading", marker: "", runs: runsOf(line.replace(HEADING, "")) };
  }
  if (numbered !== null) {
    return { kind: "item", marker: `${numbered[1]}.`, runs: runsOf(line.replace(NUMBERED, "")) };
  }
  if (BULLET.test(line)) {
    return { kind: "item", marker: "•", runs: runsOf(line.replace(BULLET, "")) };
  }
  return { kind: "paragraph", marker: "", runs: runsOf(line) };
}

export function parseMarkdown(text: string): Block[] {
  return text
    .replace(LINK, "$1")
    .replace(TRAILING_MARKS, "")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map(blockOf)
    .filter((block) => block.runs.length > 0);
}

const lengthOf = (block: Block) => block.runs.reduce((total, run) => total + run.text.length, 0);

/** O texto como a pessoa lê, sem as marcas: é sobre ele que a escrita anda. */
export function plainOf(blocks: readonly Block[]): string {
  return blocks.map((block) => block.runs.map((run) => run.text).join("")).join("\n");
}

/**
 * O que já dá para mostrar: até `solid`, firme; daí em diante, os trechos que estão surgindo. O que
 * ainda não foi escrito fica de fora.
 */
export function shownOf(
  blocks: readonly Block[],
  solid: number,
  fading: readonly Fading[],
): ShownBlock[] {
  const pieces = [
    { start: 0, end: solid, opacity: 1 },
    ...fading.map((part) => ({
      start: part.key,
      end: part.key + part.text.length,
      opacity: part.opacity,
    })),
  ];
  const shown: ShownBlock[] = [];
  let offset = 0;
  for (const block of blocks) {
    const spans: Span[] = [];
    let start = offset;
    for (const run of block.runs) {
      const end = start + run.text.length;
      for (const piece of pieces) {
        const from = Math.max(start, piece.start);
        const to = Math.min(end, piece.end);
        if (from >= to) continue;
        const text = run.text.slice(from - start, to - start);
        spans.push({ key: from, text, styles: run.styles, opacity: piece.opacity });
      }
      start = end;
    }
    const { kind, marker } = block;
    if (spans.length > 0) shown.push({ kind, marker, key: offset, spans });
    // A quebra de linha entre um bloco e outro também conta.
    offset += lengthOf(block) + 1;
  }
  return shown;
}
