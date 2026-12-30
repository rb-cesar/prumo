import { useState } from "react";
import { Button } from "@/app/components/atoms/button";

/** Apagar pede dois toques: o primeiro só avisa. */
export function RemoveButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [isArmed, setIsArmed] = useState(false);
  return (
    <Button
      variant="danger"
      label={isArmed ? "Toque de novo para excluir" : label}
      onPress={isArmed ? onConfirm : () => setIsArmed(true)}
    />
  );
}
