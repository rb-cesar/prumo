import { Link } from "react-router-dom";
import { Switch } from "@/app/components/atoms/switch";
import type { FlowCardView } from "./flow-card.mapper";
import { BOX_HEIGHT, BOX_WIDTH, MINI_HEIGHT, MINI_WIDTH, type MiniDiagram } from "./mini-diagram";

function MiniDiagramDrawing({ boxes, wires }: MiniDiagram) {
  return (
    <svg
      className="mini-diagram"
      width={MINI_WIDTH}
      height={MINI_HEIGHT}
      viewBox={`0 0 ${MINI_WIDTH} ${MINI_HEIGHT}`}
      aria-hidden="true"
    >
      {wires.map((wire) => (
        <path key={wire.id} d={wire.path} />
      ))}
      {boxes.map(({ id, family, x, y }) => (
        <rect
          key={id}
          x={x}
          y={y}
          width={BOX_WIDTH}
          height={BOX_HEIGHT}
          rx="5"
          data-family={family}
        />
      ))}
    </svg>
  );
}

/** Um fluxo da lista: o cartão abre o diagrama, e o interruptor liga e desliga. */
export function FlowCard({ flow, onToggle }: { flow: FlowCardView; onToggle: () => void }) {
  return (
    <article className="card flow-card">
      <Link className="flow-card-link" to={`/flows/${flow.id}`}>
        <MiniDiagramDrawing {...flow.miniDiagram} />
        <span className="grow">
          <strong className="block">{flow.name}</strong>
          <span className="small muted" data-incomplete={flow.isIncomplete}>
            {flow.summary}
          </span>
        </span>
      </Link>
      <Switch
        label={`Ligar: ${flow.name}`}
        isOn={flow.isOn}
        isPaused={flow.isOn && flow.isIncomplete}
        onToggle={onToggle}
      />
    </article>
  );
}
