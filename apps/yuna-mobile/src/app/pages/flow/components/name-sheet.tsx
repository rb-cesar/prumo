import { useState } from "react";
import { Button } from "@/app/components/atoms/button";
import { Field } from "@/app/components/molecules/field";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";

type Props = {
  name: string;
  onSave: (name: string) => void;
  onRemove: () => void;
  onClose: () => void;
};

export function NameSheet({ name, onSave, onRemove, onClose }: Props) {
  const [written, setWritten] = useState(name);
  return (
    <BottomSheet title="Automação" onClose={onClose}>
      <Field label="Nome" value={written} onChangeText={setWritten} />
      <Button label="Salvar" onPress={() => onSave(written)} />
      <Button variant="danger" label="Apagar automação" onPress={onRemove} />
    </BottomSheet>
  );
}
