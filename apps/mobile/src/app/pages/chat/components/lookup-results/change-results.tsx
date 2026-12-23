import type { ChatChanges } from "@prumo/shared/schemas/chat.schema";
import { useState } from "react";
import { ChangeCard } from "./change-card";
import { EditCard } from "./edit-card";
import type { FoundView } from "./found.mapper";
import { FoundCard } from "./found-card";

type ChangeResultsProps = { items: FoundView[]; changes: ChatChanges };

/** Achou um: confirma. Achou vários: a pessoa toca no certo. */
export function ChangeResults({ items, changes }: ChangeResultsProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [isByHand, setIsByHand] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);
  const chosen = items.length === 1 ? items[0] : items.find((item) => item.id === chosenId);

  if (isCancelled) return <p className="small muted">Cancelado. Nada mudou.</p>;

  if (chosen === undefined) {
    return (
      <>
        <h2 className="chat-plan-title">Qual delas?</h2>
        <ul className="stack">
          {items.map((item) => (
            <FoundCard key={item.id} found={item}>
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setChosenId(item.id)}
              >
                É esta
              </button>
            </FoundCard>
          ))}
        </ul>
      </>
    );
  }

  return (
    <ul className="stack">
      {isByHand ? (
        <EditCard key={chosen.id} found={chosen} startsOpen />
      ) : (
        <ChangeCard
          key={chosen.id}
          found={chosen}
          changes={changes}
          onEdit={() => setIsByHand(true)}
          onCancel={() => setIsCancelled(true)}
        />
      )}
    </ul>
  );
}
