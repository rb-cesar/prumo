import { Field } from "@/app/components/molecules/field";
import { RemoveButton } from "@/app/components/molecules/remove-button";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { type FlowSettingsSheetProps, useFlowSettingsSheet } from "./use-flow-settings-sheet";

/** O nome do fluxo, e onde ele se apaga. */
export function FlowSettingsSheet(props: FlowSettingsSheetProps) {
  const { view, actions } = useFlowSettingsSheet(props);
  return (
    <BottomSheet title="Este fluxo" onClose={props.onClose}>
      <Field label="Nome">
        <Field.Input value={view.name} onChange={actions.setName} />
      </Field>
      <BottomSheet.Error text={view.errorText} />
      <BottomSheet.Submit label="Salvar" onClick={() => void actions.save()} />
      <RemoveButton
        label="Apagar fluxo"
        confirmLabel="Toque de novo para apagar"
        onConfirm={() => void actions.remove()}
      />
    </BottomSheet>
  );
}
