/*
 * A automação proposta, em lista, com a escolha de criar. Depois de criada, o plano vira o cartão da
 * automação, que abre o diagrama.
 */

import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { FlowCard } from "@/app/pages/automations/flow-card";
import type { ChatEntry } from "@/app/pages/chat/chat-page.mapper";
import { type PlanEntry, usePlanCard } from "./use-plan-card";

const BRANCHES = { sim: "Se sim: ", nao: "Se não: " };

function PlanLines({ lines }: { lines: PlanEntry["lines"] }) {
  return lines.map((line, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: a posição é a ordem do passo.
    <View key={index} className="flex-row gap-2">
      <Text variant="muted">{index + 1}.</Text>
      <View className="flex-1">
        <Text variant="strong">
          {line.branch === null ? "" : BRANCHES[line.branch]}
          {line.title}
        </Text>
        {line.detail.length === 0 ? null : <Text variant="muted">{line.detail.join(" · ")}</Text>}
      </View>
    </View>
  ));
}

export function PlanCard({ entry }: { entry: Extract<ChatEntry, { kind: "plan" }> }) {
  const { state, view, actions, controls } = usePlanCard(entry);
  if (view.flow !== null) {
    return <FlowCard flow={view.flow} onOpen={controls.open} onToggle={actions.setActive} />;
  }
  return (
    <Card>
      <View className="gap-2">
        <Text variant="heading">{entry.name}</Text>
        <PlanLines lines={entry.lines} />
        {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
        {entry.isLatest ? (
          <View className="flex-row gap-2">
            <Button
              label="Criar e ligar"
              disabled={state.isBusy}
              onPress={() => actions.create(true)}
            />
            <Button
              variant="secondary"
              label="Só criar"
              disabled={state.isBusy}
              onPress={() => actions.create(false)}
            />
          </View>
        ) : null}
      </View>
    </Card>
  );
}
