import { View } from "react-native";
import { Button } from "@/app/components/atoms/button";
import { Text } from "@/app/components/atoms/text";
import { Toggle } from "@/app/components/atoms/toggle";
import { DateField } from "@/app/components/molecules/date-field";
import { Field } from "@/app/components/molecules/field";
import { OptionChips } from "@/app/components/molecules/option-chips";
import { ProfileShortcut } from "@/app/components/molecules/profile-shortcut";
import { RemoveButton } from "@/app/components/molecules/remove-button";
import { TimeField } from "@/app/components/molecules/time-field";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import type { TaskFormFields } from "./task-form";
import { type TaskFormSheetProps, useTaskFormSheet } from "./use-task-form-sheet";

const MONEY_OPTIONS: ReadonlyArray<{ value: TaskFormFields["moneyKind"]; label: string }> = [
  { value: "none", label: "Sem valor" },
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Ganho" },
];

/** Criar ou editar uma tarefa. O valor é opcional. */
export function TaskFormSheet(props: TaskFormSheetProps) {
  const { view, actions } = useTaskFormSheet(props);
  const { fields } = view;

  return (
    <BottomSheet title={view.title} onClose={props.onClose}>
      <Field
        label="O que precisa ser feito?"
        value={fields.title}
        onChangeText={(title) => actions.change({ title })}
      />
      <Text variant="muted">Milestone</Text>
      <OptionChips
        options={view.milestoneOptions}
        value={fields.milestoneId}
        onChange={(milestoneId) => actions.change({ milestoneId })}
      />
      <DateField
        label="Prazo"
        value={fields.dueDate}
        today={view.today}
        onChange={(dueDate) => actions.change({ dueDate })}
      />
      {fields.dueDate === "" ? null : (
        <>
          <View className="min-h-11 flex-row items-center gap-3">
            <Text className="flex-1">Criar também na agenda</Text>
            <Toggle
              label="Criar também na agenda"
              value={fields.inCalendar}
              onChange={(inCalendar) => actions.change({ inCalendar })}
            />
          </View>
          {fields.inCalendar ? (
            <TimeField
              label="Hora"
              empty="Dia inteiro"
              value={fields.dueTime}
              onChange={(dueTime) => actions.change({ dueTime })}
            />
          ) : null}
        </>
      )}
      <Text variant="muted">Valor (opcional)</Text>
      <OptionChips
        options={MONEY_OPTIONS}
        value={fields.moneyKind}
        onChange={(moneyKind) => actions.change({ moneyKind })}
      />
      {fields.moneyKind === "none" ? null : (
        <Field
          label="Quanto"
          keyboardType="decimal-pad"
          placeholder="0,00"
          value={fields.amountText}
          onChangeText={(amountText) => actions.change({ amountText })}
        />
      )}
      {view.errorText === null ? null : <Text variant="danger">{view.errorText}</Text>}
      {view.needsProfile ? <ProfileShortcut onLeave={props.onClose} /> : null}
      <View className="gap-2">
        <Button
          label={view.submitLabel}
          disabled={view.isWriting}
          onPress={() => void actions.submit()}
        />
        {view.canRemove ? (
          <RemoveButton label="Excluir tarefa" onConfirm={() => void actions.remove()} />
        ) : null}
      </View>
    </BottomSheet>
  );
}
