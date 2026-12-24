import { Field } from "@/app/components/molecules/field";
import { usePluginForm } from "./context";

type SelectFieldProps = {
  label: string;
  value: string | null;
  options: ReadonlyArray<readonly [string, string]>;
  emptyText?: string;
  isRequired?: boolean;
  onChange: (value: string | null) => void;
};

/** Uma escolha numa lista: a tarefa, o acontecimento, o milestone. */
export function SelectField(props: SelectFieldProps) {
  const { label, value, options, emptyText = "Escolher…", isRequired, onChange } = props;
  const { showsMissing } = usePluginForm();
  return (
    <>
      <Field label={label}>
        <Field.Select value={value ?? ""} onChange={(choice) => onChange(choice || null)}>
          <option value="">{emptyText}</option>
          {options.map(([option, text]) => (
            <option key={option} value={option}>
              {text}
            </option>
          ))}
        </Field.Select>
      </Field>
      {value === null && isRequired && showsMissing ? (
        <p className="field-issue">Falta escolher.</p>
      ) : null}
    </>
  );
}
