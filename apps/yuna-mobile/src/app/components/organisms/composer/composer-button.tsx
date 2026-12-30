import { Icon, type IconName } from "@/app/components/atoms/icon";
import { Touchable } from "@/app/components/atoms/touchable";

type Props = { icon: IconName; label: string; onPress: () => void; isMain?: boolean };

/** Os botões redondos da caixa; `isMain` é o de enviar. */
export function ComposerButton({ icon, label, onPress, isMain = false }: Props) {
  return (
    <Touchable
      wave={isMain ? "on-accent" : "accent"}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`h-11 w-11 items-center justify-center rounded-full ${isMain ? "bg-accent" : ""}`}
    >
      <Icon name={icon} color={isMain ? "on-accent" : "accent"} />
    </Touchable>
  );
}
