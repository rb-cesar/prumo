import { View } from "react-native";
import { Text } from "@/app/components/atoms/text";
import { Card } from "./card";

type Props = { toPay: string; toReceive: string };

/** Os dois cartões de dinheiro, lado a lado. */
export function MoneySummary({ toPay, toReceive }: Props) {
  return (
    <View className="flex-row gap-2">
      <View className="flex-1">
        <Card>
          <Text variant="muted">A pagar</Text>
          <Text variant="heading" className="text-[18px] leading-[25px] text-expense">
            {toPay}
          </Text>
        </Card>
      </View>
      <View className="flex-1">
        <Card>
          <Text variant="muted">A receber</Text>
          <Text variant="heading" className="text-[18px] leading-[25px] text-accent">
            {toReceive}
          </Text>
        </Card>
      </View>
    </View>
  );
}
