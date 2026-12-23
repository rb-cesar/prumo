import type { ReactNode } from "react";

function PageHeaderRoot({ children }: { children: ReactNode }) {
  return (
    <header className="app-header">
      <div>{children}</div>
    </header>
  );
}

/** A linha pequena em cima do título. */
function PageHeaderEyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="app-eyebrow">
      <span>{children}</span>
    </div>
  );
}

function PageHeaderTitle({ children }: { children: ReactNode }) {
  return <h1 className="app-title">{children}</h1>;
}

/** O topo de uma tela. */
export const PageHeader = Object.assign(PageHeaderRoot, {
  Eyebrow: PageHeaderEyebrow,
  Title: PageHeaderTitle,
});
