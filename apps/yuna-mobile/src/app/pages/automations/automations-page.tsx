import { View } from "react-native";
import { Icon } from "@/app/components/atoms/icon";
import { Text } from "@/app/components/atoms/text";
import { Card } from "@/app/components/molecules/card";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen } from "@/app/components/molecules/screen";
import { Approvals } from "@/app/components/organisms/approvals/approvals";
import type { FlowCardView } from "./automations-page.mapper";
import { FlowCard } from "./flow-card";
import { useAutomationsPage } from "./use-automations-page";

export function AutomationsPage() {
  const { state, view, controls, actions } = useAutomationsPage();
  const cardOf = (flow: FlowCardView) => (
    <FlowCard
      key={flow.id}
      flow={flow}
      onOpen={() => controls.open(flow.id)}
      onToggle={(isOn) => void actions.setActive(flow.id, isOn)}
    />
  );

  return (
    <Screen>
      <Screen.Header title="Automações" subtitle={`${view.count} no total`}>
        <Screen.IconButton icon="plus" label="Nova automação" onPress={actions.create} />
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
        {state.status !== "ready" ? null : (
          <>
            <Card onPress={controls.openIntegrations} label="Integrações">
              <View className="flex-row items-center gap-3">
                <Icon name="link" color="accent" />
                <View className="flex-1">
                  <Text variant="strong">Integrações</Text>
                  <Text variant="muted">Google e GitHub</Text>
                </View>
                <Icon name="chevron-right" />
              </View>
            </Card>
            <Approvals />
            {view.count === 0 ? (
              <EmptyCard title="Nenhuma automação" hint="Toque no + para montar a primeira." />
            ) : null}
            {view.on.map(cardOf)}
            {view.off.length === 0 ? null : <Text variant="heading">Desligadas</Text>}
            {view.off.map(cardOf)}
          </>
        )}
      </Screen.Body>
    </Screen>
  );
}
