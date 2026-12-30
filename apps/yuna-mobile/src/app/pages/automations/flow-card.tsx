import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { Toggle } from "@/app/components/atoms/toggle";
import { Card } from "@/app/components/molecules/card";
import type { FlowCardView } from "./automations-page.mapper";

type Props = {
  flow: FlowCardView;
  onOpen: () => void;
  onToggle: (isOn: boolean) => void;
};

export function FlowCard({ flow, onOpen, onToggle }: Props) {
  return (
    <Card onPress={onOpen} label={flow.name}>
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text variant="strong">{flow.name}</Text>
          <Text variant="muted">{flow.when}</Text>
        </View>
        <Toggle value={flow.isOn} label={`Ligar ${flow.name}`} onChange={onToggle} />
      </View>
      <View className="mt-2 flex-row justify-between border-t border-line pt-2">
        <Text variant="muted">{flow.lastRun}</Text>
        <Text variant="muted" className="text-accent">
          Abrir diagrama ›
        </Text>
      </View>
    </Card>
  );
}
