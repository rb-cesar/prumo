import { View } from "react-native";
import { Toggle } from "@/app/components/atoms/toggle";
import { Screen } from "@/app/components/molecules/screen";
import { FlowCanvas } from "./canvas/flow-canvas";
import { CanvasOverlay } from "./components/canvas-overlay";
import { NameSheet } from "./components/name-sheet";
import { PickerSheet } from "./components/picker-sheet";
import { useFlowPage } from "./use-flow-page";

/** A automação é o diagrama: a tela toda é dele. */
export function FlowPage() {
  const page = useFlowPage();
  const { state, view, controls, canvas, events, actions } = page;
  const { flow } = view;
  const { selection, picking } = state;

  return (
    <Screen>
      <View className="border-b border-line">
        <Screen.Header
          title={flow?.name ?? "Automação"}
          subtitle={flow === null ? null : flow.isOn ? "Ligada" : "Desligada"}
          onBack={controls.goBack}
          onTitlePress={controls.editName}
          isCompact
        >
          {flow === null ? null : (
            <>
              <Screen.IconButton
                icon="trash-2"
                color="muted"
                label="Excluir automação"
                onPress={actions.remove}
              />
              <Toggle
                value={flow.isOn}
                label="Ligar automação"
                onChange={(isOn) => void actions.setActive(isOn)}
              />
            </>
          )}
        </Screen.Header>
      </View>
      <Screen.Status status={state.status} onRetry={controls.reload} />
      <View className="flex-1">
        <FlowCanvas
          canvas={canvas}
          tiles={view.tiles}
          links={view.links}
          selectedNode={selection?.kind === "node" ? selection.id : null}
          selectedLink={selection?.kind === "wire" ? selection.index : null}
          events={events}
        />
        <CanvasOverlay {...page} />
      </View>
      {picking === null ? null : (
        <PickerSheet
          kind={view.needsTrigger && !picking.from ? "trigger" : "action"}
          onPick={actions.choose}
          onClose={controls.closePicker}
        />
      )}
      {state.isEditingName && flow !== null ? (
        <NameSheet
          name={flow.name}
          onSave={(name) => void actions.rename(name)}
          onClose={controls.closeName}
        />
      ) : null}
    </Screen>
  );
}
