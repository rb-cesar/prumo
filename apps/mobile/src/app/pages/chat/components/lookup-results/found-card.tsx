import type { ReactNode } from "react";
import type { FoundView } from "./found.mapper";

type FoundCardProps = {
  found: FoundView;
  /** A caixa de marcar, quando o cartão se escolhe. */
  mark?: ReactNode;
  children?: ReactNode;
};

export function FoundCard({ found, mark, children }: FoundCardProps) {
  return (
    <li className="chat-card">
      <div className="chat-card-head">
        {mark}
        <div className="grow">
          <div className="chat-card-kind">{found.kind}</div>
          <div className="task-title">{found.title}</div>
          <div className="small muted">{found.detail}</div>
        </div>
        {found.amount === null ? null : (
          <strong className="chat-card-amount">{found.amount}</strong>
        )}
      </div>
      {children}
    </li>
  );
}
