import { useState } from "react";
import { View } from "react-native";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";
import { Labeled } from "@/app/components/molecules/labeled";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { colors } from "@/app/styles/tokens";

type Option = { value: string; label: string };

type Props = {
  label: string;
  options: Option[];
  chosen: string[];
  /** O que aparece sem nada escolhido. */
  empty?: string;
  /** Várias de uma vez: a lista fica aberta. */
  isMultiple?: boolean;
  onPick: (value: string) => void;
};

/** Uma caixa que abre a lista do que há para escolher. */
export function SelectBox({ label, options, chosen, empty, isMultiple, onPick }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const picked = options.filter((option) => chosen.includes(option.value));
  const written = picked.map((option) => option.label).join(", ");

  return (
    <Labeled label={label}>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setIsOpen(true)}
        className="min-h-11 flex-row items-center gap-2 rounded-[10px] border border-line bg-surface px-3"
      >
        <Text className="flex-1" numberOfLines={1}>
          {written || empty || "Escolher"}
        </Text>
        <Glyph path={GLYPHS.down} color={colors.muted} size={16} />
      </Touchable>
      {isOpen ? (
        <BottomSheet title={label} onClose={() => setIsOpen(false)}>
          <View>
            {options.map((option) => (
              <Touchable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected: chosen.includes(option.value) }}
                onPress={() => {
                  onPick(option.value);
                  if (!isMultiple) setIsOpen(false);
                }}
                className="min-h-12 flex-row items-center gap-3 border-b border-line px-1"
              >
                <Text className="flex-1">{option.label}</Text>
                {chosen.includes(option.value) ? (
                  <Glyph path={GLYPHS.check} color={colors.accent} size={18} />
                ) : null}
              </Touchable>
            ))}
          </View>
        </BottomSheet>
      ) : null}
    </Labeled>
  );
}
