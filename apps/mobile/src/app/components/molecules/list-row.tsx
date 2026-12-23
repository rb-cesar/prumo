import type { ReactNode } from "react";
import { Icon, type IconName } from "@/app/components/atoms/icon";

/**
 * Uma linha de lista, da esquerda para a direita: `ListRow.Icon`, `ListRow.Text` e o que ficar no fim,
 * como `ListRow.Amount`.
 */
function ListRowRoot({ children }: { children: ReactNode }) {
  return <div className="list-row">{children}</div>;
}

function ListRowIcon({ name, tone }: { name: IconName; tone?: "pos" | undefined }) {
  return (
    <span className="list-row-icon" data-tone={tone}>
      <Icon name={name} size={19} />
    </span>
  );
}

function ListRowText({ title, detail }: { title: ReactNode; detail?: ReactNode }) {
  return (
    <div className="grow">
      <div className="list-row-title">{title}</div>
      {detail === undefined ? null : <div className="tiny">{detail}</div>}
    </div>
  );
}

export type AmountView = { text: string; label: string; isIncome: boolean };

function ListRowAmount({ text, label, isIncome }: AmountView) {
  return (
    <div className="amount" data-income={isIncome}>
      <strong>{text}</strong>
      <span>{label}</span>
    </div>
  );
}

export const ListRow = Object.assign(ListRowRoot, {
  Icon: ListRowIcon,
  Text: ListRowText,
  Amount: ListRowAmount,
});
