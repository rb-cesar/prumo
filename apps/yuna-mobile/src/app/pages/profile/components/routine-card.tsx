import type { RoutineResponse } from "@prumo/shared/schemas/routine.schema";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { TimeField } from "@/app/components/molecules/time-field";
import { lastRunText } from "./routine-card.mapper";

type Props = {
  routine: RoutineResponse;
  isRunning: boolean;
  onChangeTimes: (times: string[]) => void;
  onRunNow: () => void;
};

export function RoutineCard({ routine, isRunning, onChangeTimes, onRunNow }: Props) {
  const [first = "07:00", second = ""] = routine.times;
  const save = (...times: string[]) => onChangeTimes(times.filter((time) => time !== ""));

  return (
    <Card>
      <Text variant="heading">Rotina</Text>
      <Text variant="muted">
        Uma ou duas vezes por dia a Yuna olha e-mails, agenda, prazos e automações.
      </Text>
      <TimeField
        label="Primeiro horário"
        value={first}
        empty=""
        onChange={(time) => save(time || second, time ? second : "")}
      />
      <TimeField
        label="Segundo horário"
        value={second}
        empty="Não usar"
        onChange={(time) => save(first, time)}
      />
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
