import type { ComponentProps } from "react";

export type InputProps = Omit<ComponentProps<"input">, "className" | "onChange"> & {
  /** Dinheiro: teclado de números e algarismos alinhados. */
  isMoney?: boolean;
  onChange: (value: string) => void;
};

export function Input({ isMoney = false, onChange, ...inputProps }: InputProps) {
  const moneyProps = isMoney ? ({ inputMode: "decimal", placeholder: "0,00" } as const) : {};
  return (
    <input
      type="text"
      autoComplete="off"
      {...moneyProps}
      {...inputProps}
      className={isMoney ? "input numeric" : "input"}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
