import type { TextSource, ValueSource } from "trama-engine/editor";

/** Este app não monta textos misturados (só o app novo faz): para ele, um assim é como vazio. */
export const asValueSource = (source: TextSource | null): ValueSource | null =>
  source?.from === "template" ? null : source;
