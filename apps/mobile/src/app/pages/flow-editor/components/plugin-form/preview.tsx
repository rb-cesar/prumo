import type { ReactNode } from "react";
import type { TextSource, ValueSource } from "trama-engine/editor";
import { DataChip } from "./data-chip";
import { partsOf } from "./template";

/** O que a Action vai fazer, em uma frase. Os dados aparecem pelo nome: nada é inventado. */
export function Preview({ children }: { children: ReactNode }) {
  return (
    <section className="preview" aria-label="Prévia">
      <span className="preview-title">Vai fazer</span>
      <p>{children}</p>
    </section>
  );
}

/** Um campo de texto dentro da frase; `…` enquanto está vazio. */
export function PreviewText({ value }: { value: TextSource | null }) {
  const parts = partsOf(value);
  if (parts.length === 0) return <>“…”</>;
  return (
    <>
      “
      {parts.map((part, index) =>
        "field" in part ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: a frase é refeita inteira a cada mudança
          <DataChip key={index} name={part.field} />
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: idem
          <span key={index}>{part.text}</span>
        ),
      )}
      ”
    </>
  );
}

/** Um número, dia ou hora dentro da frase, com o formato que a pessoa lê. */
export function PreviewValue({
  value,
  format,
}: {
  value: ValueSource | null;
  format: (written: string | number) => string;
}) {
  if (value === null || (value.from === "fixed" && value.value === "")) return <>…</>;
  return value.from === "field" ? <DataChip name={value.name} /> : format(value.value);
}
