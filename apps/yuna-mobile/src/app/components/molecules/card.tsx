import { View } from "react-native";
import { Touchable } from "@/app/components/atoms/touchable";

type Props = { children: React.ReactNode; onPress?: () => void; label?: string };

const BOX = "rounded-[14px] border border-line bg-surface px-3 py-2.5";

export function Card({ children, onPress, label }: Props) {
  if (onPress === undefined) return <View className={BOX}>{children}</View>;
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={BOX}
    >
      {children}
    </Touchable>
  );
}
