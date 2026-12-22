import { Link } from "react-router-dom";
import { Chip } from "@/app/components/atoms/chip";
import { ProgressBar } from "@/app/components/atoms/progress-bar";
import type { MilestoneCardView } from "./milestone-card.mapper";

export function MilestoneCard({ card }: { card: MilestoneCardView }) {
  return (
    <Link className="card milestone-card" to={`/milestones/${card.id}`}>
      <span className="row between">
        <span className="milestone-title">{card.title}</span>
        {card.dateText === null ? null : (
          <Chip text={card.dateText} tone={card.isLate ? "neg" : null} />
        )}
      </span>
      <ProgressBar ratio={card.progress} tone="pos" />
      <span className="milestone-foot">
        <span>{card.countText}</span>
        <span className="milestone-money">
          {card.openMoney.length === 0 ? card.moneyNoteText : null}
          {card.openMoney.map((money) => (
            <strong key={money.text} data-income={money.isIncome}>
              {money.text}
            </strong>
          ))}
        </span>
      </span>
    </Link>
  );
}
