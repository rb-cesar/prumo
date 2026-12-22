import { BaseEdge, EdgeLabelRenderer, type EdgeProps, getBezierPath } from "@xyflow/react";
import type { MouseEvent } from "react";
import { Icon } from "@/app/components/atoms/icon";
import type { FlowEdge } from "@/controllers/flow.controller";
import type { WireEdge as WireEdgeType } from "./canvas-elements";
import { useCanvasActions } from "./use-canvas-actions";

/** Largura da faixa em volta da linha que aceita o toque. */
const TOUCH_WIDTH = 34;
/** A área de toque de uma saída passa da bolinha dela: a linha começa mais acima, na bolinha. */
const PORT_MARGIN = 14;

/** A linha entre dois blocos. Tocada, mostra como pôr um bloco no meio ou apagar a ligação. */
export function WireEdge({ data, sourceY, ...position }: EdgeProps<WireEdgeType>) {
  const { insertInEdge, removeEdge } = useCanvasActions();
  const [path, labelX, labelY] = getBezierPath({ ...position, sourceY: sourceY - PORT_MARGIN });
  if (data === undefined) return null;
  const { edge, mark } = data;
  /** Sem isto, o toque no botão contaria também como um toque na linha. */
  const onlyHere = (act: (edge: FlowEdge) => void) => (event: MouseEvent) => {
    event.stopPropagation();
    act(edge);
  };
  return (
    <>
      <BaseEdge
        className="flow-wire"
        path={path}
        interactionWidth={TOUCH_WIDTH}
        data-mark={mark ?? undefined}
      />
      {mark === "selected" ? (
        <EdgeLabelRenderer>
          <div
            className="flow-wire-actions nodrag nopan"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            <button
              className="flow-round-button"
              type="button"
              aria-label="Colocar um bloco no meio"
              data-tone="accent"
              onClick={onlyHere(insertInEdge)}
            >
              <Icon name="plus" />
            </button>
            <button
              className="flow-round-button"
              type="button"
              aria-label="Apagar a ligação"
              data-tone="neg"
              onClick={onlyHere(removeEdge)}
            >
              <Icon name="trash" />
            </button>
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
