import { router } from "expo-router";
import { View } from "react-native";
import { ProgressBar } from "@/app/components/atoms/progress-bar";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import type { MilestoneCardView } from "./milestone-card.mapper";

export function MilestoneCard({ card }: { card: MilestoneCardView }) {
  return (
    <Card label={card.title} onPress={() => router.push(`/milestone/${card.id}`)}>
      <View className="gap-1.5">
        <Text variant="heading">{card.title}</Text>
        <Text variant="muted">{card.detail}</Text>
        <ProgressBar progress={card.progress} />
        {card.toPay === null && card.toReceive === null ? null : (
          <View className="flex-row gap-3">
            {card.toPay === null ? null : (
              <Text variant="strong" className="text-expense">
                {card.toPay}
              </Text>
            )}
            {card.toReceive === null ? null : (
              <Text variant="strong" className="text-accent">
                {card.toReceive}
              </Text>
            )}
          </View>
        )}
      </View>
    </Card>
  );
}
