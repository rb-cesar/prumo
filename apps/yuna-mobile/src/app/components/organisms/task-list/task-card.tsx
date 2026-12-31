import { View } from "react-native";
import { CheckButton } from "@/app/components/atoms/check-button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import type { TaskRowView } from "@/app/shared/task-row.mapper";
import { useOpenTaskStore } from "@/stores/open-task.store";

/** O cartão da tarefa: o mesmo na conversa, na lista e no milestone. */
export function TaskCard({ row, onToggle }: { row: TaskRowView; onToggle: () => void }) {
  const open = useOpenTaskStore((state) => state.open);

  return (
    <Card label={row.title} onPress={() => open(row.id)}>
      <View className="flex-row items-center gap-2.5">
        <CheckButton
          label={`${row.isClosed ? "Reabrir" : "Concluir"}: ${row.title}`}
          isChecked={row.isClosed}
          onPress={onToggle}
        />
        <View className="flex-1">
          <Text variant="strong" className={row.isClosed ? "text-muted line-through" : ""}>
            {row.title}
          </Text>
          {row.detail === null ? null : (
            <Text variant="muted" className={row.isLate ? "text-danger" : ""}>
              {row.detail}
            </Text>
          )}
        </View>
        {row.amount === null ? null : (
          <Text variant="strong" className={row.amount.isIncome ? "text-accent" : "text-expense"}>
            {row.amount.text}
          </Text>
        )}
      </View>
    </Card>
  );
}
