import { View } from "react-native";
import { Icon } from "./icon";
import { Touchable } from "./touchable";

type Props = { label: string; isChecked: boolean; onPress: () => void };

export function CheckButton({ label, isChecked, onPress }: Props) {
  return (
    <Touchable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: isChecked }}
      onPress={onPress}
      hitSlop={6}
      // A caixa maior dá lugar para a onda sem empurrar o que está em volta.
      className="-m-[11px] h-10 w-10 items-center justify-center rounded-full"
    >
      <View
        className={`h-[18px] w-[18px] items-center justify-center rounded-full border-2 ${isChecked ? "border-accent bg-accent" : "border-muted"}`}
      >
        {isChecked ? <Icon name="check" size={12} color="on-accent" /> : null}
      </View>
    </Touchable>
  );
}
