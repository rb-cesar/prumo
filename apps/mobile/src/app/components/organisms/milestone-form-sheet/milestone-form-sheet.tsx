import { Field } from "@/app/components/molecules/field";
import { RemoveButton } from "@/app/components/molecules/remove-button";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { type MilestoneFormSheetProps, useMilestoneFormSheet } from "./use-milestone-form-sheet";

/** Criar ou editar um milestone. */
export function MilestoneFormSheet(props: MilestoneFormSheetProps) {
  const { view, actions } = useMilestoneFormSheet(props);

  return (
    <BottomSheet title={view.sheetTitle} onClose={props.onClose}>
      <Field label="Nome">
        <Field.Input type="text" value={view.title} onChange={actions.changeTitle} />
      </Field>
      <Field label="Prazo (opcional)">
        <Field.Input type="date" value={view.dueDate} onChange={actions.changeDueDate} />
      </Field>
      <BottomSheet.Error text={view.errorText} />
      <BottomSheet.Submit label={view.submitLabel} onClick={() => void actions.submit()} />
      {view.canRemove ? (
        <>
          <RemoveButton
            label="Excluir milestone"
            confirmLabel="Toque de novo para excluir"
            onConfirm={() => void actions.remove()}
          />
          <p className="small muted">As tarefas dele não são excluídas: ficam sem milestone.</p>
        </>
      ) : null}
    </BottomSheet>
  );
}
