import { View } from "react-native";
import { Input } from "@/app/components/atoms/input";
import { Text } from "@/app/components/atoms/text";

type Props = React.ComponentProps<typeof Input> & { label: string };

export function Field({ label, ...input }: Props) {
  return (
    <View className="rounded-[10px] border border-line px-3 pt-1.5">
      <Text variant="muted">{label}</Text>
      <Input accessibilityLabel={label} {...input} />
    </View>
  );
}
