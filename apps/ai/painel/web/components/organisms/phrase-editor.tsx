import { useState } from "react";
import type { Phrase, PhraseUse } from "../../../shared/phrases.ts";
import { blankItem } from "../../phrase-texts.ts";
import { Button } from "../atoms/button.tsx";
import { ItemFields } from "./item-fields.tsx";

type PhraseEditorProps = { phrase: Phrase; onSave: (phrase: Phrase) => void };

export function PhraseEditor({ phrase, onSave }: PhraseEditorProps) {
  const [itens, setItens] = useState(phrase.itens);
  const save = (use: PhraseUse) => onSave({ ...phrase, itens, use });
  const empty = itens.length === 0;
  return (
    <div className="stack">
      {itens.map((item, position) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: os itens não mudam de ordem
        <fieldset key={position} className="item">
          <ItemFields
            item={item}
            today={phrase.hoje}
            onChange={(changed) =>
              setItens(itens.map((one, index) => (index === position ? changed : one)))
            }
          />
          <button
            type="button"
            className="link"
            onClick={() => setItens(itens.filter((_, index) => index !== position))}
          >
            Tirar este item
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="link"
        onClick={() => setItens([...itens, blankItem(phrase.frase)])}
      >
        + Outro item na mesma frase
      </button>
      <div className="actions">
        <Button variant="primary" disabled={empty} onClick={() => save("treino")}>
          Usar no treino
        </Button>
        <Button variant="secondary" disabled={empty} onClick={() => save("prova")}>
          Guardar para a prova
        </Button>
        <Button variant="danger" onClick={() => save("fora")}>
          Não usar
        </Button>
      </div>
    </div>
  );
}
