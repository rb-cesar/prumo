import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import type { UndoStep } from "@/app/pages/chat/chat-page.mapper";
import { useUndo } from "./use-undo";

export function UndoButton({ steps }: { steps: UndoStep[] }) {
  const { isDone, errorText, undo } = useUndo(steps);
  return (
    <View className="gap-1 self-start">
      {isDone ? (
        <Text variant="muted">Desfeito.</Text>
      ) : (
        <Button variant="secondary" label="Desfazer" onPress={() => void undo()} />
      )}
      {errorText === null ? null : <Text variant="danger">{errorText}</Text>}
    </View>
  );
}
