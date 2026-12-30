import { View } from "react-native";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";
import { Card } from "@/app/components/molecules/card";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Screen } from "@/app/components/molecules/screen";
import { Approvals } from "@/app/components/organisms/approvals/approvals";
import { colors } from "@/app/styles/tokens";
import type { FlowCardView } from "./automations-page.mapper";
import { FlowCard } from "./flow-card";
import { useAutomationsPage } from "./use-automations-page";

const onText = (count: number) => (count === 1 ? "1 ligada" : `${count} ligadas`);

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
      <Screen.Header title="Automações" subtitle={onText(view.on.length)}>
        <Touchable
          wave="on-accent"
          accessibilityRole="button"
          accessibilityLabel="Nova automação"
          onPress={actions.create}
          className="h-11 w-11 items-center justify-center rounded-full bg-accent"
        >
          <Glyph path={GLYPHS.plus} color={colors["on-accent"]} size={22} strokeWidth={2.2} />
        </Touchable>
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.errorText === null ? null : <Text variant="danger">{state.errorText}</Text>}
        {state.status !== "ready" ? null : (
          <>
            <Card onPress={controls.openIntegrations} label="Integrações">
              <View className="min-h-8 flex-row items-center gap-3">
                <Glyph path={GLYPHS.plug} color={colors.accent} size={20} />
                <Text variant="strong" className="flex-1">
                  Integrações
                </Text>
                <Text variant="muted">
                  {view.connected === 1 ? "1 ativa" : `${view.connected} ativas`}
                </Text>
                <Glyph path={GLYPHS.next} color={colors.accent} size={16} />
              </View>
            </Card>
            <Approvals />
            {view.count === 0 ? (
              <EmptyCard title="Nenhuma automação" hint="Toque no + para montar a primeira." />
            ) : null}
            {view.on.map(cardOf)}
            {view.off.length === 0 ? null : <Text variant="muted">Desligadas</Text>}
            {view.off.map(cardOf)}
          </>
        )}
      </Screen.Body>
    </Screen>
  );
}
