import { Pressable, View } from "react-native";

type Props = { children: React.ReactNode; onPress?: () => void; label?: string };

const BOX = "rounded-[14px] border border-line bg-surface px-3 py-2.5";

export function Card({ children, onPress, label }: Props) {
  if (onPress === undefined) return <View className={BOX}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={BOX}
    >
      {children}
    </Pressable>
  );
}
