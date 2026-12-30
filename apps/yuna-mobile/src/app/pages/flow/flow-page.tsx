import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Toggle } from "@/app/components/atoms/toggle";
import { EmptyCard } from "@/app/components/molecules/empty-card";
import { Field } from "@/app/components/molecules/field";
import { Screen } from "@/app/components/molecules/screen";
import { Approvals } from "@/app/components/organisms/approvals/approvals";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { AddStepSheet } from "./add-step-sheet";
import { StepCard } from "./step-card";
import { useFlowPage } from "./use-flow-page";

function RenameSheet(props: { name: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(props.name);
  return (
    <BottomSheet title="Nome da automação" onClose={props.onClose}>
      <Field label="Nome" value={name} onChangeText={setName} autoFocus />
      <Button label="Salvar" onPress={() => props.onSave(name)} />
    </BottomSheet>
  );
}

export function FlowPage() {
  const { state, view, controls, actions } = useFlowPage();
  const { flow } = view;

  return (
    <Screen>
      <Screen.Header
        title={flow?.name ?? "Automação"}
        subtitle={flow === null ? null : flow.isOn ? "Ligada" : "Desligada"}
        onBack={controls.goBack}
      >
        {flow === null ? null : (
          <>
            <Screen.IconButton
              icon="edit-2"
              label="Mudar o nome"
              onPress={controls.startRenaming}
            />
            <Toggle
              value={flow.isOn}
              label="Ligar"
              onChange={(isOn) => void actions.setActive(isOn)}
            />
          </>
        )}
      </Screen.Header>
      <Screen.Body>
        <Screen.Status status={state.status} onRetry={controls.reload} />
        {state.status === "ready" && flow === null ? (
          <EmptyCard title="Esta automação não existe mais" hint="Volte para a lista." />
        ) : null}
        {state.message === null ? null : (
          <Text variant={state.message.isError ? "danger" : "muted"}>{state.message.text}</Text>
        )}
        {flow === null ? null : (
          <>
            <Approvals flowId={flow.id} />
            {view.needsTrigger ? (
              <Button
                label={
                  view.steps.length === 0 ? "Adicionar o primeiro passo" : "Escolher quando começa"
                }
                onPress={controls.addFirst}
              />
            ) : null}
            {view.steps.map((step, index) => {
              const next = step.next;
              return (
                <View key={step.id} className="gap-1">
                  <StepCard step={step} onPress={() => controls.openStep(step.id)} />
                  {index === view.steps.length - 1 || next === null ? null : (
                    <View className="self-center">
                      <Screen.IconButton
                        icon="plus"
                        label="Adicionar um passo aqui"
                        color="muted"
                        onPress={() => controls.addBetween(next)}
                      />
                    </View>
                  )}
                </View>
              );
            })}
            {view.steps.length === 0 ? null : (
              <Button variant="secondary" label="+ Adicionar passo" onPress={controls.addAtEnd} />
            )}
            {view.canRun ? (
              <Button label="Executar fluxo" onPress={() => void actions.run()} />
            ) : null}
            <Button variant="danger" label="Apagar automação" onPress={actions.remove} />
          </>
        )}
      </Screen.Body>
      {state.adding === null ? null : (
        <AddStepSheet
          kind={state.adding}
          onPick={(entry) => void actions.pick(entry)}
          onClose={controls.closeAdding}
        />
      )}
      {state.isRenaming && flow !== null ? (
        <RenameSheet
          name={flow.name}
          onSave={(name) => void actions.rename(name)}
          onClose={controls.stopRenaming}
        />
      ) : null}
    </Screen>
  );
}
