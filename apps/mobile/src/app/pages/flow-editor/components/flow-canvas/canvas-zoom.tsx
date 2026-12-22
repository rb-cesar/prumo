import { type FitViewOptions, useReactFlow } from "@xyflow/react";
import { Icon } from "@/app/components/atoms/icon";

const MOVE = { duration: 200 };

/** Aproximar, afastar e ver tudo. */
export function CanvasZoom({ fitOptions }: { fitOptions: FitViewOptions }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return (
    <div className="flow-zoom">
      <button type="button" aria-label="Aproximar" onClick={() => void zoomIn(MOVE)}>
        <Icon name="plus" />
      </button>
      <button type="button" aria-label="Afastar" onClick={() => void zoomOut(MOVE)}>
        <Icon name="minus" />
      </button>
      <button
        type="button"
        aria-label="Ver tudo"
        onClick={() => void fitView({ ...fitOptions, ...MOVE })}
      >
        <Icon name="fit" />
      </button>
    </div>
  );
}
