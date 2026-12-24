import { Handle, type NodeProps, Position } from "@xyflow/react";
import type { FlowPort } from "trama-engine/editor";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import { FAMILY_DISPLAYS } from "@/app/shared/flow-block-displays";
import { BlockCard } from "../block-card";
import type { BlockNode as BlockNodeType } from "./canvas-elements";
import { useCanvasActions } from "./use-canvas-actions";

const NEXT_FAMILIES = ["treatment", "output"] as const;

const PORT_NAMES: Record<FlowPort, string> = { out: "saída", yes: "Sim", no: "Não" };

type NextButtonProps = {
  family: "treatment" | "output";
  label: string;
  name: string;
  /** Sem ele, é o ícone da família. */
  icon?: IconName;
  onClick: () => void;
};

/** O botão embaixo de uma saída solta. */
function NextButton({ family, label, name, icon, onClick }: NextButtonProps) {
  return (
    <button
      type="button"
      data-family={family}
      aria-label={name}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <span className="flow-next-icon">
        <Icon name={icon ?? FAMILY_DISPLAYS[family].icon} size={20} />
      </span>
      {label}
    </button>
  );
}

/** Um bloco no diagrama: o cartão, o encaixe de cima e a saída de baixo. */
export function BlockNode({ id, data }: NodeProps<BlockNodeType>) {
  const { tapPort, addAfter } = useCanvasActions();
  const { view, mark, linkingPort, openPorts } = data;
  const branches = view.ports.length > 1;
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
          data-port={port}
          aria-label={
            branches
              ? `Ligar a saída ${PORT_NAMES[port]} de ${view.title}`
              : `Ligar a saída de ${view.title}`
          }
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
          {branches ? <span className="flow-port-name">{PORT_NAMES[port]}</span> : null}
        </Handle>
      ))}
      {branches || openPorts.length === 0 ? null : (
        <div className="flow-next nodrag nopan">
          {NEXT_FAMILIES.map((family) => (
            <NextButton
              key={family}
              family={family}
              label={FAMILY_DISPLAYS[family].label}
              name={`Criar ${FAMILY_DISPLAYS[family].label} aqui`}
              onClick={() => addAfter(id, "out", family)}
            />
          ))}
        </div>
      )}
      {branches
        ? openPorts.map((port) => (
            <div className="flow-next nodrag nopan" data-port={port} key={port}>
              <NextButton
                family="treatment"
                icon="plus"
                label={PORT_NAMES[port]}
                name={`Criar depois do ${PORT_NAMES[port]}`}
                onClick={() => addAfter(id, port)}
              />
            </div>
          ))
        : null}
    </>
  );
}
