import { Glyph } from "@/app/components/atoms/glyph";
import { Touchable } from "@/app/components/atoms/touchable";

type Props = { label: string; path: string; size?: number; onPress: () => void };

/** Os botões quadrados que ficam sobre o diagrama. */
export function CanvasButton({ label, path, size = 18, onPress }: Props) {
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface"
    >
      <Glyph path={path} size={size} />
    </Touchable>
  );
}
