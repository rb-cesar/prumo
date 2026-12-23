import type { ReactNode } from "react";

/** Uma parte da tela: `Section.Title` e o conteúdo, num cartão. */
function SectionRoot({ children }: { children: ReactNode }) {
  return <section>{children}</section>;
}

function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function SectionCard({ children }: { children: ReactNode }) {
  return <div className="card stack">{children}</div>;
}

export const Section = Object.assign(SectionRoot, { Title: SectionTitle, Card: SectionCard });
