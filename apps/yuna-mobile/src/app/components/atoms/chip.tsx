import { Pressable } from "react-native";
import { Text } from "./text";

type Props = { label: string; isSelected: boolean; onPress: () => void };

export function Chip({ label, isSelected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      className={`min-h-9 justify-center rounded-full border border-line px-3 ${isSelected ? "bg-accent-soft" : ""}`}
    >
      <Text variant="strong" className={`text-[13px] ${isSelected ? "text-accent" : "text-muted"}`}>
        {label}
      </Text>
    </Pressable>
  );
}
