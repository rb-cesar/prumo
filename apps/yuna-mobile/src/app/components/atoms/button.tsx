import { Text } from "./text";
import { Touchable } from "./touchable";

type Props = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
};

const BOXES = {
  primary: "bg-accent border-accent",
  secondary: "border-line",
  danger: "border-danger",
};
const LABELS = { primary: "text-on-accent", secondary: "text-ink", danger: "text-danger" };
const WAVES = { primary: "on-accent", secondary: "accent", danger: "danger" } as const;

export function Button({ label, onPress, variant = "primary", disabled = false }: Props) {
  return (
    <Touchable
      wave={WAVES[variant]}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`min-h-11 items-center justify-center rounded-full border px-4 ${BOXES[variant]} ${disabled ? "opacity-50" : ""}`}
    >
      <Text variant="strong" className={LABELS[variant]}>
        {label}
      </Text>
    </Touchable>
  );
}
