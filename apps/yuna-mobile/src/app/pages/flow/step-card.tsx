import { View } from "react-native";
import { Icon } from "@/app/components/atoms/icon";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import type { StepCardView } from "./flow-page.mapper";

export function StepCard({ step, onPress }: { step: StepCardView; onPress: () => void }) {
  return (
    <Card onPress={onPress} label={step.title}>
      <View className="flex-row items-center gap-3">
        <Icon name={step.icon} color="accent" />
        <View className="flex-1">
          <Text variant="strong">{step.title}</Text>
          <Text variant="muted">{step.subtitle}</Text>
        </View>
        <Icon name="chevron-right" />
      </View>
      {step.warning === null ? null : <Text variant="danger">{step.warning}</Text>}
    </Card>
  );
}
