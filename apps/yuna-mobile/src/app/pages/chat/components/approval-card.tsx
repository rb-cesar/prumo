import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";

type Props = { question: string; title: string; onAnswer: (approved: boolean) => void };

/** O ok para apagar. */
export function ApprovalCard({ question, title, onAnswer }: Props) {
  return (
    <Card>
      <View className="gap-2">
        <Text variant="muted">{question}</Text>
        <Text variant="strong">{title}</Text>
        <View className="flex-row gap-2">
          <Button variant="danger" label="Apagar" onPress={() => onAnswer(true)} />
          <Button variant="secondary" label="Manter" onPress={() => onAnswer(false)} />
        </View>
      </View>
    </Card>
  );
}
