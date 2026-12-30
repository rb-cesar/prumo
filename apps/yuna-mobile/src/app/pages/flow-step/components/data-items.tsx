import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { MONO } from "@/app/styles/mono";
import type { DataItem } from "../flow-step.mapper";

type Props = { items: DataItem[]; empty: string };

export function DataItems({ items, empty }: Props) {
  if (items.length === 0) return <Text variant="muted">{empty}</Text>;
  return items.map((item, index) => (
    <View
      // biome-ignore lint/suspicious/noArrayIndexKey: os itens não têm nome próprio.
      key={index}
      className="gap-0.5 rounded-[10px] border border-line bg-surface px-3 py-2"
    >
      {item.rows.map((row) => (
        <View key={row.name} className="flex-row justify-between gap-3">
          <Text variant="muted" className="text-accent" style={MONO}>
            {row.name}
          </Text>
          <Text className="flex-1 text-right">{row.value}</Text>
        </View>
      ))}
    </View>
  ));
}
