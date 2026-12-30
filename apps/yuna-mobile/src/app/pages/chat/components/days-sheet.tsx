import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { Screen } from "@/app/components/molecules/screen";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { useDaysSheet } from "./use-days-sheet";

/** Os dias da conversa, do mais novo para o mais antigo. */
export function DaysSheet({ onClose }: { onClose: () => void }) {
  const { state, view, actions } = useDaysSheet(onClose);

  return (
    <BottomSheet title="Dias" onClose={onClose}>
      <Screen.Status status={state.status} onRetry={actions.reload} />
      {state.status === "ready" && view.days.length === 0 ? (
        <Text variant="muted">Ainda não há conversa guardada.</Text>
      ) : null}
      {view.days.map(({ day, label, preview, isCurrent }) => (
        <Card key={day} label={label} onPress={() => actions.open(day, isCurrent)}>
          <Text variant="strong">{label}</Text>
          <Text variant="muted" numberOfLines={1}>
            {preview}
          </Text>
        </Card>
      ))}
    </BottomSheet>
  );
}
