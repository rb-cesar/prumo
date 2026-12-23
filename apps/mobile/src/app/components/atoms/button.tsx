import type { ComponentProps } from "react";

const VARIANT_CLASSES = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
  /** Sem fundo: o passo que ainda vai pedir confirmação. */
  ghost: "bg-transparent text-neg-ink",
} as const;

type ButtonProps = Omit<ComponentProps<"button">, "className" | "type"> & {
  variant: keyof typeof VARIANT_CLASSES;
};

/** O botão que ocupa a largura toda. */
export function Button({ variant, ...buttonProps }: ButtonProps) {
  return (
    <button
      {...buttonProps}
      className={`btn btn-block ${VARIANT_CLASSES[variant]}`}
      type="button"
    />
  );
}
