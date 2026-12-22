import { useState } from "react";
import { Field } from "@/app/components/molecules/field";
import type { PhraseWord } from "@/app/shared/flow-block-phrase";
import type { FlowNode } from "@/controllers/flow.controller";

type WordFieldProps = {
  field: NonNullable<PhraseWord["field"]>;
  onChoose: (node: FlowNode) => void;
};

/** O campo de quem não quer nenhuma das opções. O que não serve fica só aqui, sem mudar o bloco. */
export function WordField({ field, onChoose }: WordFieldProps) {
  const [value, setValue] = useState(field.value);

  function change(written: string): void {
    setValue(written);
    const node = field.choiceOf(written);
    if (node !== null) onChoose(node);
  }

  return (
    <Field label={field.label}>
      {field.kind === "money" ? (
        <Field.Money value={value} onChange={change} />
      ) : (
        <Field.Input type={field.kind} value={value} onChange={change} />
      )}
    </Field>
  );
}
