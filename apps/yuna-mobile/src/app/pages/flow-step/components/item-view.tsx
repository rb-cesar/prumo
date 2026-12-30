import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { Screen } from "@/app/components/molecules/screen";
import type { DataPage } from "../flow-step.mapper";

type Props = { page: DataPage; empty: string; onPage: (index: number) => void };

export function ItemView({ page, empty, onPage }: Props) {
  if (page.rows.length === 0) return <Text variant="muted">{empty}</Text>;
  return (
    <Card>
      {page.count > 1 ? (
        <View className="flex-row items-center justify-end">
          <Screen.IconButton
            icon="chevron-left"
            label="Item anterior"
            onPress={() => onPage(page.index - 1)}
          />
          <Text variant="muted">
            {page.index + 1} de {page.count}
          </Text>
          <Screen.IconButton
            icon="chevron-right"
            label="Próximo item"
            onPress={() => onPage(page.index + 1)}
          />
        </View>
      ) : null}
      {page.rows.map((row) => (
        <View key={row.name} className="flex-row gap-3 py-0.5">
          <Text variant="muted" className="w-24">
            {row.name}
          </Text>
          <Text className="flex-1">{row.value}</Text>
        </View>
      ))}
    </Card>
  );
}
