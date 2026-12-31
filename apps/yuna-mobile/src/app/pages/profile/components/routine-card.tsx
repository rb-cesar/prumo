import type { RoutineResponse, RoutineWindow } from "@prumo/shared/schemas/routine.schema";
import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { TimeField } from "@/app/components/molecules/time-field";
import { lastRunText } from "./routine-card.mapper";

type Props = {
  routine: RoutineResponse;
  isRunning: boolean;
  onChangeWindow: (window: RoutineWindow) => void;
  onRunNow: () => void;
};

export function RoutineCard({ routine, isRunning, onChangeWindow, onRunNow }: Props) {
  const { from, to } = routine;

  return (
    <Card>
      <Text variant="heading">Rotina</Text>
      <Text variant="muted">
        De hora em hora a Yuna olha e-mails, agenda, prazos e automações. Só fala quando há
        novidade.
      </Text>
      <View className="flex-row justify-between">
        <View className="w-[48.5%]">
          <TimeField
            label="Começa às"
            value={from}
            onChange={(time) => onChangeWindow({ from: time, to })}
          />
        </View>
        <View className="w-[48.5%]">
          <TimeField
            label="Vai até"
            value={to}
            onChange={(time) => onChangeWindow({ from, to: time })}
          />
        </View>
      </View>
      <Text variant="muted">{lastRunText(routine.lastReport)}</Text>
      <Button
        variant="secondary"
        label={isRunning ? "Rodando…" : "Rodar agora"}
        disabled={isRunning}
        onPress={onRunNow}
      />
    </Card>
  );
}
