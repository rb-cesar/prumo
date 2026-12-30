import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { DateField } from "@/app/components/molecules/date-field";
import { Field } from "@/app/components/molecules/field";
import { RemoveButton } from "@/app/components/molecules/remove-button";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { type MilestoneFormSheetProps, useMilestoneFormSheet } from "./use-milestone-form-sheet";

/** Criar ou editar um milestone. */
export function MilestoneFormSheet(props: MilestoneFormSheetProps) {
  const { view, actions } = useMilestoneFormSheet(props);

  return (
    <BottomSheet title={view.sheetTitle} onClose={props.onClose}>
      <Field label="Nome" value={view.title} onChangeText={actions.changeTitle} />
      <DateField
        label="Prazo (opcional)"
        value={view.dueDate}
        today={view.today}
        onChange={actions.changeDueDate}
      />
      {view.errorText === null ? null : <Text variant="danger">{view.errorText}</Text>}
      <Button label={view.submitLabel} onPress={() => void actions.submit()} />
      {view.canRemove ? (
        <>
          <RemoveButton label="Excluir milestone" onConfirm={() => void actions.remove()} />
          <Text variant="muted">As tarefas dele não são excluídas: ficam sem milestone.</Text>
        </>
      ) : null}
    </BottomSheet>
  );
}
