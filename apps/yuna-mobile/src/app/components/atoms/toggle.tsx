import { Switch } from "react-native";
import { colors } from "@/app/styles/tokens";

type Props = { value: boolean; label: string; onChange: (value: boolean) => void };

export function Toggle({ value, label, onChange }: Props) {
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      trackColor={{ false: colors.line, true: colors["accent-soft"] }}
      thumbColor={value ? colors.accent : colors.muted}
    />
  );
}
