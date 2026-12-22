import type { PhrasePart } from "@/app/shared/flow-block-phrase";
import type { FlowNode } from "@/controllers/flow.controller";
import { usePhraseEditor } from "./use-phrase-editor";
import { WordField } from "./word-field";

type PhraseEditorProps = { phrase: readonly PhrasePart[]; onChange: (node: FlowNode) => void };

/** A frase do bloco: tocar numa palavra abre as opções dela. */
export function PhraseEditor({ phrase, onChange }: PhraseEditorProps) {
  const { view, actions } = usePhraseEditor(phrase);
  const { openWord } = view;
  return (
    <>
      <p className="phrase">
        {phrase.map((part, index) =>
          part.kind === "text" ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: os pedaços de uma frase não mudam de lugar
            <span key={index}>{part.text}</span>
          ) : (
            <button
              key={part.key}
              className="phrase-word"
              type="button"
              aria-expanded={part.key === openWord?.key}
              data-missing={part.isMissing}
              onClick={() => actions.toggleWord(part.key)}
            >
              {part.text}
            </button>
          ),
        )}
      </p>
      {openWord === null ? null : (
        <div className="stack">
          <div className="chip-row">
            {openWord.options.map((option) => (
              <button
                key={option.label}
                className="filter-chip"
                type="button"
                aria-pressed={option.isSelected}
                onClick={() => onChange(option.choice)}
              >
                {option.label}
              </button>
            ))}
          </div>
          {openWord.field === null ? null : (
            <WordField
              key={openWord.field.kind + openWord.key}
              field={openWord.field}
              onChoose={onChange}
            />
          )}
        </div>
      )}
    </>
  );
}
