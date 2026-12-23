import { useState } from "react";
import type { FoundView } from "./found.mapper";
import { FoundCard } from "./found-card";
import { MilestoneEditForm } from "./milestone-edit-form";
import { TaskEditForm } from "./task-edit-form";

/** Um resultado que se edita no próprio cartão; sozinho, já nasce aberto. */
export function EditCard({ found, startsOpen }: { found: FoundView; startsOpen: boolean }) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  const [wasSaved, setWasSaved] = useState(false);
  const controls = {
    onSaved() {
      setWasSaved(true);
      setIsOpen(false);
    },
    onCancel: () => setIsOpen(false),
  };

  return (
    <FoundCard found={found}>
      {isOpen ? (
        found.task === undefined ? (
          <MilestoneEditForm milestone={found.milestone} {...controls} />
        ) : (
          <TaskEditForm task={found.task} {...controls} />
        )
      ) : (
        <>
          {wasSaved ? <p className="small muted">Salvo.</p> : null}
          <button className="btn btn-secondary" type="button" onClick={() => setIsOpen(true)}>
            Editar
          </button>
        </>
      )}
    </FoundCard>
  );
}
