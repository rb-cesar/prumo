import type { FlowField, FlowNodeOf } from "trama-engine/editor";
import { ValueField } from "../value-field";

type NoticeActionFormProps = {
  node: FlowNodeOf<"notice-action">;
  incoming: readonly FlowField[];
  onChange: (node: FlowNodeOf<"notice-action">) => void;
};

/** A Action de Aviso: a mensagem que aparece no Prumo. */
export function NoticeActionForm({ node, incoming, onChange }: NoticeActionFormProps) {
  return (
    <ValueField
      label="Mensagem"
      fixedLabel="Texto"
      kind="text"
      value={node.settings.message}
      incoming={incoming}
      onChange={(message) => onChange({ ...node, settings: { message } })}
    />
  );
}
