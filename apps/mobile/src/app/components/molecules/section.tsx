import type { ReactNode } from "react";

/** Uma parte da tela: `Section.Title`, com um contador ou um botão ao lado, e o conteúdo. */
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

function SectionCount({ value }: { value: number }) {
  return <span className="count">{value}</span>;
}

export const Section = Object.assign(SectionRoot, { Title: SectionTitle, Count: SectionCount });
