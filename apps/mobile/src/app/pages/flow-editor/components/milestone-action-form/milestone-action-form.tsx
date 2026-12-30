import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { FlowField, FlowNodeOf, MilestoneActionSettings } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { Segmented } from "@/app/components/molecules/segmented";
import { ValueField } from "../value-field";

const DIRECTIONS: Array<{ value: MilestoneActionSettings["direction"]; label: string }> = [
  { value: "expense", label: "Despesa" },
  { value: "income", label: "Receita" },
];

type MilestoneActionFormProps = {
  node: FlowNodeOf<"milestone-action">;
  milestones: readonly Milestone[];
  incoming: readonly FlowField[];
  onChange: (node: FlowNodeOf<"milestone-action">) => void;
};

/** A Action de Milestone: criar uma tarefa nele. */
export function MilestoneActionForm(props: MilestoneActionFormProps) {
  const { node, milestones, incoming, onChange } = props;
  const { milestoneId, title, dueDate, amount, direction } = node.settings;
  const change = (settings: Partial<MilestoneActionSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <>
      <Field label="Milestone">
        <Field.Select
          value={milestoneId ?? ""}
          onChange={(value) => change({ milestoneId: value || null })}
        >
          <option value="">Escolher…</option>
          {milestones.map((milestone) => (
            <option key={milestone.id} value={milestone.id}>
              {milestone.title}
            </option>
          ))}
        </Field.Select>
      </Field>
      <ValueField
        label="Título"
        fixedLabel="Texto"
        kind="text"
        value={title}
        incoming={incoming}
        onChange={(next) => change({ title: next })}
      />
      <ValueField
        label="Prazo"
        fixedLabel="Dia"
        kind="date"
        value={dueDate}
        incoming={incoming}
        emptyText="Sem prazo"
        onChange={(next) => change({ dueDate: next })}
      />
      <ValueField
        label="Valor"
        fixedLabel="Valor, em reais"
        kind="number"
        value={amount}
        incoming={incoming}
        emptyText="Sem valor"
        onChange={(next) => change({ amount: next })}
      />
      {amount === null ? null : (
        <Segmented
          kind="choice"
          label="Tipo"
          value={direction}
          onChange={(value) => change({ direction: value })}
          options={DIRECTIONS}
        />
      )}
    </>
  );
}
