import type { ReactNode } from "react";

/** Uma etapa do caminho: `Stage.Details` guarda o que é só para quem quer ir fundo. */
function StageRoot(props: {
  number: number;
  title: string;
  summary: string;
  badge?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const { number, title, summary, badge, open, onToggle, children } = props;
  return (
    <section className="card stage">
      <button type="button" className="stage-head" aria-expanded={open} onClick={onToggle}>
        <span className="stage-number">{number}</span>
        <span className="grow">
          <strong>{title}</strong>
          <span className="small muted">{summary}</span>
        </span>
        {badge ? <span className="chip">{badge}</span> : null}
      </button>
      {open ? <div className="stack stage-body">{children}</div> : null}
    </section>
  );
}

function StageDetails({ terms }: { terms: [term: string, text: string][] }) {
  return (
    <details className="details">
      <summary>Detalhes técnicos</summary>
      <dl>
        {terms.map(([term, text]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export const Stage = Object.assign(StageRoot, { Details: StageDetails });
