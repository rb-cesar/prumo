import type { DriveActionSettings, FlowField, FlowNodeOf } from "trama-engine/editor";
import { PluginForm } from "../plugin-form";

type DriveActionFormProps = {
  node: FlowNodeOf<"drive-action">;
  incoming: readonly FlowField[];
  isNew: boolean;
  onChange: (node: FlowNodeOf<"drive-action">) => void;
};

/** A Action do Drive: o nome do arquivo e o que vai dentro dele. */
export function DriveActionForm({ node, incoming, isNew, onChange }: DriveActionFormProps) {
  const { name, lines } = node.settings;
  const change = (settings: Partial<DriveActionSettings>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <PluginForm plugin="drive" incoming={incoming} showsMissing={!isNew}>
      <PluginForm.Text
        label="Nome do arquivo"
        value={name}
        isRequired
        onChange={(value) => change({ name: value })}
      />
      <PluginForm.TextList
        itemName="Linha"
        addLabel="+ Linha"
        items={lines}
        onChange={(value) => change({ lines: value })}
      />
      <PluginForm.Preview>
        Criar no Drive o arquivo <PluginForm.PreviewText value={name} />.
      </PluginForm.Preview>
    </PluginForm>
  );
}
