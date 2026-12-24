import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type { FlowNodeOf, MilestoneTriggerEvent } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import { MILESTONE_EVENT_LABELS, type PhrasePart } from "@/app/shared/flow-block-phrase";
import { TriggerPhrase } from "../trigger-phrase";

type MilestoneTriggerFormProps = {
  node: FlowNodeOf<"milestone-trigger">;
  phrase: readonly PhrasePart[];
  milestones: readonly Milestone[];
  onChange: (node: FlowNodeOf<"milestone-trigger">) => void;
};

/** O Trigger de Milestone: o que acontece com uma tarefa e em qual milestone. */
export function MilestoneTriggerForm(props: MilestoneTriggerFormProps) {
  const { node, phrase, milestones, onChange } = props;
  const { milestoneId, event } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"milestone-trigger">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <>
      <TriggerPhrase phrase={phrase} />
      <Field label="Quando">
        <Field.Select
          value={event ?? ""}
          onChange={(value) => change({ event: (value || null) as MilestoneTriggerEvent | null })}
        >
          <option value="">Escolher…</option>
          {Object.entries(MILESTONE_EVENT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Field.Select>
      </Field>
      <Field label="Milestone">
        <Field.Select
          value={milestoneId ?? ""}
          onChange={(value) => change({ milestoneId: value || null })}
        >
          <option value="">Escolher…</option>
          {milestones.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </Field.Select>
      </Field>
      <p className="small muted">
        Sai: titulo, valor, tipo, prazo, hora, prioridade, milestone, situacao.
      </p>
    </>
  );
}
