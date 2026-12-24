import { useRef } from "react";
import type { TextSource } from "trama-engine/editor";
import { TextField } from "./text-field";

type TextListProps = {
  /** O nome de cada item: "Coluna", "Linha". */
  itemName: string;
  addLabel: string;
  items: ReadonlyArray<TextSource | null>;
  onChange: (items: Array<TextSource | null>) => void;
};

/** Vários campos de texto em ordem: as colunas de uma linha, as linhas de um arquivo. */
export function TextList({ itemName, addLabel, items, onChange }: TextListProps) {
  /** Cada campo guarda o próprio cursor: tirar um do meio não pode trocar o conteúdo dos outros. */
  const keys = useRef<string[]>([]);
  while (keys.current.length < items.length) keys.current.push(crypto.randomUUID());

  return (
    <>
      {items.map((item, index) => (
        <div key={keys.current[index]} className="stack">
          <TextField
            label={`${itemName} ${index + 1}`}
            value={item}
            onChange={(value) =>
              onChange(items.map((other, position) => (position === index ? value : other)))
            }
          />
          {items.length === 1 ? null : (
            <button
              className="more-toggle"
              type="button"
              onClick={() => {
                keys.current.splice(index, 1);
                onChange(items.filter((_, position) => position !== index));
              }}
            >
              Tirar {itemName.toLowerCase()} {index + 1}
            </button>
          )}
        </div>
      ))}
      <button
        className="btn btn-secondary"
        type="button"
        onClick={() => onChange([...items, null])}
      >
        {addLabel}
      </button>
    </>
  );
}
