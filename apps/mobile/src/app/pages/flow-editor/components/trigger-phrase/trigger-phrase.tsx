import type { PhrasePart } from "@/app/shared/flow-block-phrase";

/** A frase de um Trigger, que se completa sozinha conforme os campos abaixo dela. */
export function TriggerPhrase({ phrase }: { phrase: readonly PhrasePart[] }) {
  return (
    <p className="phrase">
      {phrase.map((part, index) =>
        part.kind === "text" ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: os pedaços de uma frase não mudam de lugar
          <span key={index}>{part.text}</span>
        ) : (
          <strong key={part.key}>{part.isMissing ? "…" : part.text}</strong>
        ),
      )}
    </p>
  );
}
