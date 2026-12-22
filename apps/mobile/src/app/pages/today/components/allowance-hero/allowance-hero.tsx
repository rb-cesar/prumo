import type { AllowanceHeroView } from "./allowance-hero.mapper";

export function AllowanceHero({ hero }: { hero: AllowanceHeroView }) {
  return (
    <section className="hero" aria-label="Quanto posso gastar hoje">
      <div className="hero-label">Pode gastar hoje</div>
      <div className="hero-amount">{hero.allowanceText}</div>
      <p className="hero-detail">{hero.detailText}</p>
      <div>
        <div className="pace" role="img" aria-label={hero.paceCaption}>
          <div
            className="pace-fill"
            data-tone={hero.paceIsAhead ? "ahead" : "steady"}
            style={{ width: `${hero.spentPercent}%` }}
          />
          <div className="pace-marker" style={{ left: `${hero.monthElapsedPercent}%` }} />
        </div>
        <p className="pace-caption mt-2">{hero.paceCaption} A marca é o dia de hoje.</p>
      </div>
    </section>
  );
}
