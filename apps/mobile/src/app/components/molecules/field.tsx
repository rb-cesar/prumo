import {
  createContext,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  useContext,
  useId,
} from "react";

const FieldIdContext = createContext<string | undefined>(undefined);

type FieldProps = { label: string; children: ReactNode };

/**
 * Um campo de formulário: o rótulo e, dentro, `Field.Input` ou `Field.Select`, já ligados a ele.
 * `Field.Row` põe dois lado a lado.
 */
function FieldRoot({ label, children }: FieldProps) {
  const id = useId();
  return (
    <FieldIdContext.Provider value={id}>
      <div className="field">
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
        {children}
      </div>
    </FieldIdContext.Provider>
  );
}

type ValueProps = { value: string; onChange: (value: string) => void };

function FieldInput({
  onChange,
  ...attributes
}: Omit<InputHTMLAttributes<HTMLInputElement>, keyof ValueProps | "id"> & ValueProps) {
  return (
    <input
      className="input"
      id={useContext(FieldIdContext)}
      autoComplete="off"
      onChange={(event) => onChange(event.target.value)}
      {...attributes}
    />
  );
}

function FieldMoney(props: ValueProps) {
  return <FieldInput type="text" inputMode="decimal" placeholder="0,00" {...props} />;
}

function FieldSelect({
  onChange,
  ...attributes
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, keyof ValueProps | "id"> & ValueProps) {
  return (
    <select
      className="select"
      id={useContext(FieldIdContext)}
      onChange={(event) => onChange(event.target.value)}
      {...attributes}
    />
  );
}

function FieldRow({ children }: { children: ReactNode }) {
  return <div className="field-row">{children}</div>;
}

export const Field = Object.assign(FieldRoot, {
  Input: FieldInput,
  Money: FieldMoney,
  Select: FieldSelect,
  Row: FieldRow,
});
