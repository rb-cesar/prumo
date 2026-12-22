import { useState } from "react";

type RemoveButtonProps = { label: string; confirmLabel: string; onConfirm: () => void };

/** Excluir pede dois toques: o primeiro troca o texto, o segundo exclui. */
export function RemoveButton({ label, confirmLabel, onConfirm }: RemoveButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <button
      className="btn btn-danger btn-block"
      type="button"
      onClick={isAsking ? onConfirm : () => setIsAsking(true)}
    >
      {isAsking ? confirmLabel : label}
    </button>
  );
}
