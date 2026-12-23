import { createContext, type ReactNode, useContext } from "react";
import { Icon } from "@/app/components/atoms/icon";
import { usePlanCard } from "./use-plan-card";

type PlanCardState = {
  isMarked: boolean;
  isBlocked: boolean;
  isAdjusting: boolean;
  toggleAdjusting: () => void;
};

const PlanCardContext = createContext<PlanCardState>({
  isMarked: false,
  isBlocked: false,
  isAdjusting: false,
  toggleAdjusting: () => {},
});

type PlanCardProps = {
  isMarked: boolean;
  isBlocked: boolean;
  /** Um cartão sozinho, ou com algo a resolver, já nasce com os campos abertos. */
  startsOpen: boolean;
  children: ReactNode;
};

function PlanCardRoot({ isMarked, isBlocked, startsOpen, children }: PlanCardProps) {
  const { view, actions } = usePlanCard(startsOpen || isBlocked);
  return (
    <PlanCardContext value={{ isMarked, isBlocked, ...view, ...actions }}>
      <li className="chat-card" data-marked={isMarked} data-blocked={isBlocked}>
        {children}
      </li>
    </PlanCardContext>
  );
}

type PlanCardHeadProps = {
  kind: string;
  title: string;
  amount: string | null;
  onToggle: () => void;
  /** As linhas abaixo do título. */
  children: ReactNode;
};

function PlanCardHead({ kind, title, amount, onToggle, children }: PlanCardHeadProps) {
  const { isMarked, isBlocked } = useContext(PlanCardContext);
  return (
    <div className="chat-card-head">
      <label className="chat-mark">
        <input
          className="sr-only"
          type="checkbox"
          aria-label={title}
          checked={isMarked}
          disabled={isBlocked}
          onChange={onToggle}
        />
        <span className="chat-mark-box" aria-hidden="true">
          {isBlocked ? <Icon name="lock" size={18} /> : null}
          {isMarked ? <Icon name="check" size={16} /> : null}
        </span>
      </label>
      <div className="grow">
        <div className="chat-card-kind">{kind}</div>
        <div className="task-title">{title}</div>
        {children}
      </div>
      {amount === null ? null : <strong className="chat-card-amount">{amount}</strong>}
    </div>
  );
}

/** Os campos, que só aparecem enquanto o cartão está sendo ajustado. */
function PlanCardFields({ children }: { children: ReactNode }) {
  const { isAdjusting } = useContext(PlanCardContext);
  return isAdjusting ? <div className="stack">{children}</div> : null;
}

function PlanCardAdjust() {
  const { isAdjusting, toggleAdjusting } = useContext(PlanCardContext);
  return (
    <button
      className="link chat-adjust"
      type="button"
      aria-expanded={isAdjusting}
      onClick={toggleAdjusting}
    >
      {isAdjusting ? "Recolher" : "Ajustar"}
    </button>
  );
}

/** A base dos cartões do chat: `<PlanCard><PlanCard.Head …/><PlanCard.Fields …/></PlanCard>`. */
export const PlanCard = Object.assign(PlanCardRoot, {
  Head: PlanCardHead,
  Fields: PlanCardFields,
  Adjust: PlanCardAdjust,
});
