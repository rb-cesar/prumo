import { Button } from "@/app/components/atoms/button";
import { FormError } from "@/app/components/atoms/form-error";
import { BottomSheet } from "@/app/components/molecules/bottom-sheet";
import { Field } from "@/app/components/molecules/field";
import { useNewGoalSheet } from "./use-new-goal-sheet";

export function NewGoalSheet({ onClose }: { onClose: () => void }) {
  const { state, view, actions } = useNewGoalSheet({ onClose });
  const { form } = view;

  return (
    <BottomSheet onClose={onClose}>
      <BottomSheet.Title>Nova meta</BottomSheet.Title>
      <Field>
        <Field.Label>Nome da meta</Field.Label>
        <Field.Input
          placeholder="Ex.: Viagem de julho"
          value={form.title}
          onChange={(title) => actions.change("title", title)}
        />
      </Field>
      <Field>
        <Field.Label>Quanto quero juntar</Field.Label>
        <Field.Input
          isMoney
          value={form.targetText}
          onChange={(targetText) => actions.change("targetText", targetText)}
        />
      </Field>
      <Field>
        <Field.Label>Quanto já tenho guardado (opcional)</Field.Label>
        <Field.Input
          isMoney
          value={form.initialSavedText}
          onChange={(initialSavedText) => actions.change("initialSavedText", initialSavedText)}
        />
      </Field>
      <Field>
        <Field.Label>Prazo</Field.Label>
        <Field.Input
          type="date"
          value={form.dueDate}
          onChange={(dueDate) => actions.change("dueDate", dueDate)}
        />
      </Field>
      <FormError text={view.errorText} />
      <Button variant="primary" disabled={state.isWriting} onClick={actions.submit}>
        Salvar
      </Button>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </BottomSheet>
  );
}
