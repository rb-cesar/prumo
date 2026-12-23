import { useState } from "react";
import type { Phrase } from "../../../shared/phrases.ts";
import { Chip } from "../atoms/chip.tsx";
import { PhraseEditor } from "./phrase-editor.tsx";

type PhraseListProps = { phrases: Phrase[]; onSave: (phrase: Phrase) => void };

/** As frases; tocar numa abre o gabarito dela. */
export function PhraseList({ phrases, onSave }: PhraseListProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="run-list">
      {phrases.length === 0 ? <p className="empty">Nenhuma frase aqui.</p> : null}
      {phrases.map((phrase) => (
        <div key={phrase.id} className="phrase">
          <button
            type="button"
            className="run-row"
            aria-expanded={openId === phrase.id}
            onClick={() => setOpenId(openId === phrase.id ? null : phrase.id)}
          >
            <strong>{phrase.frase}</strong>
            {phrase.hint ? <Chip label={phrase.hint} tone="near" /> : null}
          </button>
          {openId === phrase.id ? <PhraseEditor phrase={phrase} onSave={onSave} /> : null}
        </div>
      ))}
    </div>
  );
}
