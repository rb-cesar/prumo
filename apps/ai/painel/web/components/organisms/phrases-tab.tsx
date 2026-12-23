import { useState } from "react";
import type { Phrase, PhraseUse } from "../../../shared/phrases.ts";
import { USE_LABELS } from "../../phrase-texts.ts";
import { Button } from "../atoms/button.tsx";
import { Chip } from "../atoms/chip.tsx";
import { Section } from "../molecules/section.tsx";
import { Tabs } from "../molecules/tabs.tsx";
import { PhraseEditor } from "./phrase-editor.tsx";

type PhrasesTabProps = {
  phrases: Phrase[];
  onImport: () => void;
  onSave: (phrase: Phrase) => void;
};

export function PhrasesTab({ phrases, onImport, onSave }: PhrasesTabProps) {
  const [shown, setShown] = useState<PhraseUse>("pendente");
  const [openId, setOpenId] = useState<string | null>(null);
  const count = (use: PhraseUse) => phrases.filter((phrase) => phrase.use === use).length;
  const listed = phrases.filter((phrase) => phrase.use === shown);
  return (
    <>
      <Section>
        <Section.Title title="Coletar e conferir" />
        <Section.Card>
          <p className="small muted">
            São frases que você mandou no chat. Confira a resposta certa de cada uma (o gabarito) e
            escolha: <strong>Treino</strong> ensina o modelo; <strong>Prova</strong> fica guardada
            para dar a nota e nunca é ensinada.
          </p>
          <div className="actions">
            <Button variant="primary" onClick={onImport}>
              Trazer do chat
            </Button>
          </div>
        </Section.Card>
      </Section>
      <Tabs
        value={shown}
        onChange={setShown}
        options={(Object.keys(USE_LABELS) as PhraseUse[]).map((use) => ({
          value: use,
          label: `${USE_LABELS[use]} ${count(use)}`,
        }))}
      />
      <div className="card flush run-list">
        {listed.length === 0 ? <p className="empty">Nenhuma frase aqui.</p> : null}
        {listed.map((phrase) => (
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
    </>
  );
}
