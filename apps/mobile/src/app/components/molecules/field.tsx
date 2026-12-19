import { createContext, type ReactNode, useContext, useId } from "react";
import { Input, type InputProps } from "@/app/components/atoms/input";

/** O id que liga o rótulo ao campo. */
const FieldIdContext = createContext<string | undefined>(undefined);

function FieldRoot({ children }: { children: ReactNode }) {
  return (
    <FieldIdContext value={useId()}>
      <div className="field">{children}</div>
    </FieldIdContext>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <label className="field-label" htmlFor={useContext(FieldIdContext)}>
      {children}
    </label>
  );
}

function FieldInput(inputProps: Omit<InputProps, "id">) {
  return <Input {...inputProps} id={useContext(FieldIdContext)} />;
}

/** Um campo de formulário: `<Field><Field.Label>Nome</Field.Label><Field.Input … /></Field>`. */
export const Field = Object.assign(FieldRoot, { Label: FieldLabel, Input: FieldInput });
