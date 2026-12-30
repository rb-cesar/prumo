import { View } from "react-native";
import { Icon } from "@/app/components/atoms/icon";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";

type Props = { detail: string; onPress: () => void };

/** O cartão que leva aos milestones, na largura da tela. */
export function MilestonesButton({ detail, onPress }: Props) {
  return (
    <Card label="Milestones" onPress={onPress}>
      <View className="flex-row items-center gap-3">
        <Icon name="flag" color="accent" />
        <View className="flex-1">
          <Text variant="heading">Milestones</Text>
          <Text variant="muted">{detail}</Text>
        </View>
        <Icon name="chevron-right" />
      </View>
    </Card>
  );
}
