type ProgressBarProps = {
  /** De 0 a 1; o que passar disso enche a barra. */
  ratio: number;
  tone?: "near" | "over" | "pos" | undefined;
};

/** Só o desenho: quem usa escreve o andamento em texto ao lado. */
export function ProgressBar({ ratio, tone }: ProgressBarProps) {
  return (
    <span className="bar block" data-tone={tone} aria-hidden="true">
      <span style={{ width: `${Math.round(Math.min(1, ratio) * 100)}%` }} />
    </span>
  );
}
