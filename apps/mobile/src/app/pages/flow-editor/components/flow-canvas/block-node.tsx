import { Handle, type NodeProps, Position } from "@xyflow/react";
import { Icon } from "@/app/components/atoms/icon";
import { FAMILY_DISPLAYS } from "@/app/shared/flow-block-displays";
import { BlockCard } from "../block-card";
import type { BlockNode as BlockNodeType } from "./canvas-elements";
import { useCanvasActions } from "./use-canvas-actions";

const NEXT_FAMILIES = ["treatment", "output"] as const;

/** Um bloco no diagrama: o cartão, o encaixe de cima e a saída de baixo. */
export function BlockNode({ id, data }: NodeProps<BlockNodeType>) {
  const { tapPort, addAfter } = useCanvasActions();
  const { view, mark, linkingPort, isOpenEnded } = data;
  return (
    <>
      <BlockCard
        family={view.family}
        mark={mark}
        isLoose={view.isLoose}
        label={`${view.title}, ${view.familyLabel}`}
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
      {view.ports.map((port) => (
        <Handle
          key={port}
          className="flow-port"
          id={port}
          type="source"
          position={Position.Bottom}
          role="button"
          tabIndex={0}
          aria-label={`Ligar a saída de ${view.title}`}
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
        </Handle>
      ))}
      {isOpenEnded ? (
        <div className="flow-next nodrag nopan">
          {NEXT_FAMILIES.map((family) => (
            <button
              key={family}
              type="button"
              data-family={family}
              aria-label={`Criar ${FAMILY_DISPLAYS[family].label} aqui`}
              onClick={(event) => {
                event.stopPropagation();
                addAfter(id, family);
              }}
            >
              <span className="flow-next-icon">
                <Icon name={FAMILY_DISPLAYS[family].icon} size={20} />
              </span>
              {FAMILY_DISPLAYS[family].label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
