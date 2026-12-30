import { Pressable, View } from "react-native";
import { Icon } from "./icon";

type Props = { label: string; isChecked: boolean; onPress: () => void };

export function CheckButton({ label, isChecked, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: isChecked }}
      onPress={onPress}
      hitSlop={14}
    >
      <View
        className={`h-[18px] w-[18px] items-center justify-center rounded-full border-2 ${isChecked ? "border-accent bg-accent" : "border-muted"}`}
      >
        {isChecked ? <Icon name="check" size={12} color="on-accent" /> : null}
      </View>
    </Pressable>
  );
}
