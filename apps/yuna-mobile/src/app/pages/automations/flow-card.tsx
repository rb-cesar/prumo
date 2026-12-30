import { View } from "react-native";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Text } from "@/app/components/atoms/text";
import { Toggle } from "@/app/components/atoms/toggle";
import { Touchable } from "@/app/components/atoms/touchable";
import { colors } from "@/app/styles/tokens";
import type { FlowCardView } from "./automations-page.mapper";

type Props = {
  flow: FlowCardView;
  onOpen: () => void;
  onToggle: (isOn: boolean) => void;
};

export function FlowCard({ flow, onOpen, onToggle }: Props) {
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={flow.name}
      onPress={onOpen}
      className="rounded-[14px] border border-line bg-surface"
    >
      <View className="flex-row gap-3 px-3 py-2.5">
        <View className="flex-1">
          <Text variant="strong">{flow.name}</Text>
          <Text variant="muted">{flow.when}</Text>
          <Text variant="muted" className={flow.hasRun ? "text-accent" : ""}>
            {flow.lastRun}
          </Text>
        </View>
        <View className="pt-1.5">
          <Toggle value={flow.isOn} label={`Ligar ${flow.name}`} onChange={onToggle} />
        </View>
      </View>
      <View className="min-h-10 flex-row items-center justify-between border-t border-line bg-ink/5 px-3">
        <Text variant="strong" className="text-[13px] text-accent">
          Abrir diagrama
        </Text>
        <Glyph path={GLYPHS.next} color={colors.accent} size={16} />
      </View>
    </Touchable>
  );
}
