import { Chip } from "@/app/components/atoms/chip";
import { ProgressBar } from "@/app/components/atoms/progress-bar";
import type { EnvelopeRowView } from "./envelope-row.mapper";

type EnvelopeRowProps = {
  row: EnvelopeRowView;
  isSelected: boolean;
  onToggle: (envelopeId: string) => void;
};

const BAR_TONE_BY_STATUS = { ok: undefined, "near-limit": "near", "over-budget": "over" } as const;

/** Um envelope: gasto contra o valor, barra e situação. Tocar filtra o que foi pago. */
export function EnvelopeRow({ row, isSelected, onToggle }: EnvelopeRowProps) {
  return (
    <button
      className="envelope"
      type="button"
      aria-pressed={isSelected}
      onClick={() => onToggle(row.id)}
    >
      <span className="envelope-head">
        <span className="envelope-name">
          {row.name}
          {row.isFixed ? <span className="tiny"> fixo</span> : null}
        </span>{" "}
        <span className="small numeric muted">
          {row.spentText} de {row.budgetText}
        </span>
      </span>{" "}
      <ProgressBar ratio={row.fillRatio} tone={BAR_TONE_BY_STATUS[row.status]} />
      <span>
        <Chip {...row.statusChip} />
      </span>
    </button>
  );
}
