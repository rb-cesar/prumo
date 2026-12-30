import { useEffect, useLayoutEffect, useRef } from "react";
import type { FlowField, TextSource } from "trama-engine/editor";
import { fieldIssue } from "./field-issue";
import { partsOf, sourceOfParts } from "./template";
import { chipElement, drawParts, insertChip, readParts } from "./template-dom";

type TemplateBoxInput = {
  value: TextSource | null;
  incoming: readonly FlowField[];
  onChange: (value: TextSource | null) => void;
};

export function useTemplateBox({ value, incoming, onChange }: TemplateBoxInput) {
  const box = useRef<HTMLDivElement>(null);
  /** O que o campo mostra, para só redesenhar quando o valor mudar por fora: redesenhar tira o cursor. */
  const shown = useRef("null");
  const cursor = useRef<Range | null>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (element === null || JSON.stringify(value) === shown.current) return;
    shown.current = JSON.stringify(value);
    drawParts(element, partsOf(value));
  }, [value]);

  useEffect(() => {
    for (const chip of box.current?.querySelectorAll<HTMLElement>("[data-field]") ?? []) {
      const field = {
        name: chip.dataset.field ?? "",
        kind: chip.dataset.kind as FlowField["kind"],
      };
      chip.toggleAttribute("data-wrong", fieldIssue(incoming, field) !== null);
    }
  });

  function read(): void {
    if (box.current === null) return;
    const next = sourceOfParts(readParts(box.current));
    shown.current = JSON.stringify(next);
    onChange(next);
  }

  return {
    box,
    actions: {
      read,
      keepCursor(): void {
        const selection = window.getSelection();
        if (selection === null || selection.rangeCount === 0) return;
        const range = selection.getRangeAt(0);
        if (box.current?.contains(range.startContainer)) cursor.current = range.cloneRange();
      },
      add({ name, kind }: FlowField): void {
        if (box.current === null) return;
        insertChip(box.current, chipElement(name, kind), cursor.current);
        cursor.current = null;
        read();
      },
      /** O × de um dado. */
      tap(target: EventTarget): void {
        if (!(target instanceof HTMLButtonElement)) return;
        target.closest("[data-field]")?.remove();
        cursor.current = null;
        read();
      },
    },
  };
}
