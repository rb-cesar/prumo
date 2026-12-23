import type { ReactNode } from "react";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: o controle vem em children
    <label className="field">
      <span className="tiny">{label}</span>
      {children}
    </label>
  );
}
