import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";

/** O nome em cima do campo. */
export function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-1">
      <Text variant="muted">{label}</Text>
      {children}
    </View>
  );
}
