import { Handle, type NodeProps, Position } from "@xyflow/react";
import { BlockCard } from "../block-card";
import type { BlockNode as BlockNodeType } from "./canvas-elements";
import { useCanvasActions } from "./use-canvas-actions";

/** Onde fica cada saída: uma só no meio; as duas de uma decisão, dos lados. */
const PORT_POSITIONS = { out: "50%", yes: "25%", no: "75%" };

/** Um bloco no diagrama: o cartão, o encaixe de cima e as saídas de baixo. */
export function BlockNode({ id, data }: NodeProps<BlockNodeType>) {
  const { tapPort } = useCanvasActions();
  const { view, mark, linkingPort } = data;
  return (
    <>
      <BlockCard
        family={view.family}
        mark={mark}
        isLoose={view.isLoose}
        label={`${view.title}, ${view.familyLabel.toLowerCase()}`}
      >
        <BlockCard.Family
          icon={view.familyIcon}
          label={view.familyLabel}
          note={view.isLoose ? "solto" : ""}
        />
        <BlockCard.Line {...view.enters} />
        <BlockCard.Body
          icon={view.icon}
          title={view.title}
          phrase={view.phrase}
          asksApproval={view.asksApproval}
        />
        <BlockCard.Line {...view.leaves} />
      </BlockCard>
      {view.family === "input" ? null : (
        <Handle className="flow-target" type="target" position={Position.Top} />
      )}
      {view.ports.map(({ port, label }) => (
        <Handle
          key={port}
          className="flow-port"
          id={port}
          type="source"
          position={Position.Bottom}
          style={{ left: PORT_POSITIONS[port] }}
          role="button"
          tabIndex={0}
          aria-label={`Ligar a saída ${label} de ${view.title}`.replace("  ", " ")}
          data-active={linkingPort === port}
          onClick={(event) => {
            event.stopPropagation();
            tapPort(id, port);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") tapPort(id, port);
          }}
        >
          <span className="flow-port-dot" />
          {label === "" ? null : <span className="flow-port-label">{label}</span>}
        </Handle>
      ))}
    </>
  );
}
