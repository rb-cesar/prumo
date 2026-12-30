import { Pressable, View } from "react-native";

type Props = { value: boolean; label: string; onChange: (value: boolean) => void };

export function Toggle({ value, label, onChange }: Props) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      hitSlop={10}
      className={`h-[26px] w-11 justify-center rounded-full px-[3px] ${value ? "items-end bg-accent" : "items-start bg-track"}`}
    >
      <View className="h-5 w-5 rounded-full bg-ink" />
    </Pressable>
  );
}
