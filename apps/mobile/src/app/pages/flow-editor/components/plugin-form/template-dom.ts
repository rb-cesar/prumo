/*
 * O campo que mistura texto e dados é um elemento editável: o texto é texto, e cada dado é um pedaço
 * que não se edita por dentro. Aqui se desenha e se lê esse elemento.
 */

import type { FlowFieldKind, TextPart } from "trama-engine/editor";

export function chipElement(field: string, kind: FlowFieldKind): HTMLSpanElement {
  const chip = document.createElement("span");
  chip.className = "data-chip";
  chip.contentEditable = "false";
  chip.dataset.field = field;
  chip.dataset.kind = kind;
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "×";
  remove.setAttribute("aria-label", `Tirar ${field}`);
  chip.append(field, remove);
  return chip;
}

export function drawParts(box: HTMLElement, parts: readonly TextPart[]): void {
  box.replaceChildren(
    ...parts.map((part) =>
      "field" in part ? chipElement(part.field, part.kind) : document.createTextNode(part.text),
    ),
  );
}

/** O que está no campo agora. Quebras de linha e espaços "duros" do teclado viram espaço comum. */
export function readParts(box: Node): TextPart[] {
  const parts: TextPart[] = [];
  const write = (text: string) => {
    const clean = text.replace(/\s/g, " ");
    const last = parts.at(-1);
    if (last !== undefined && "text" in last) last.text += clean;
    else if (clean !== "") parts.push({ text: clean });
  };
  const visit = (node: Node) => {
    if (node instanceof HTMLElement && node.dataset.field !== undefined) {
      parts.push({ field: node.dataset.field, kind: node.dataset.kind as FlowFieldKind });
    } else if (node.nodeType === Node.TEXT_NODE) write(node.textContent ?? "");
    else for (const child of node.childNodes) visit(child);
  };
  for (const child of box.childNodes) visit(child);
  return parts;
}

/** Põe o dado onde o cursor está, ou no fim, com um espaço depois para continuar escrevendo. */
export function insertChip(box: HTMLElement, chip: HTMLElement, cursor: Range | null): void {
  const space = document.createTextNode(" ");
  if (cursor !== null && box.contains(cursor.startContainer)) {
    cursor.deleteContents();
    cursor.insertNode(space);
    cursor.insertNode(chip);
  } else {
    const written = box.textContent ?? "";
    if (written !== "" && !/\s$/.test(written)) box.append(" ");
    box.append(chip, space);
  }
  const selection = window.getSelection();
  if (selection === null || document.activeElement !== box) return;
  const after = document.createRange();
  after.setStartAfter(space);
  after.collapse(true);
  selection.removeAllRanges();
  selection.addRange(after);
}
