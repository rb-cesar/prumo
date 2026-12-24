import type { FlowNodeOf } from "trama-engine/editor";
import { Field } from "@/app/components/molecules/field";
import type { PhrasePart } from "@/app/shared/flow-block-phrase";
import { SpreadsheetSelect } from "../spreadsheet-select";
import { TriggerPhrase } from "../trigger-phrase";

type SheetsTriggerFormProps = {
  node: FlowNodeOf<"sheets-trigger">;
  phrase: readonly PhrasePart[];
  onChange: (node: FlowNodeOf<"sheets-trigger">) => void;
};

/** O Trigger das Planilhas: qual planilha e a que horas. */
export function SheetsTriggerForm({ node, phrase, onChange }: SheetsTriggerFormProps) {
  const { spreadsheet, time } = node.settings;
  const change = (settings: Partial<FlowNodeOf<"sheets-trigger">["settings"]>) =>
    onChange({ ...node, settings: { ...node.settings, ...settings } });

  return (
    <>
      <TriggerPhrase phrase={phrase} />
      <SpreadsheetSelect value={spreadsheet} onChange={(value) => change({ spreadsheet: value })} />
      <Field label="Horário">
        <Field.Input
          type="time"
          value={time}
          onChange={(value) => {
            if (value !== "") change({ time: value });
          }}
        />
      </Field>
      <p className="small muted">
        Sai: linhas (uma por linha da planilha, pelos títulos), data e hora. Só lê nesse horário.
      </p>
    </>
  );
}
