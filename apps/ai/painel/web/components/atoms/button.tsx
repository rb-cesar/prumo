import type { ComponentProps } from "react";

type ButtonProps = Omit<ComponentProps<"button">, "className" | "type"> & {
  variant: "primary" | "secondary" | "danger";
};

export function Button({ variant, ...buttonProps }: ButtonProps) {
  return <button {...buttonProps} className={`btn btn-${variant}`} type="button" />;
}
