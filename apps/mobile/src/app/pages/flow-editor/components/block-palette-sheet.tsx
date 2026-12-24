import { useState } from "react";
import type { FlowBlockFamily, FlowNodeType } from "trama-engine/editor";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import { Segmented } from "@/app/components/molecules/segmented";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { FAMILY_DISPLAYS, PLUGINS, TREATMENT_NODES } from "@/app/shared/flow-block-displays";

type BlockPaletteSheetProps = {
  title: string;
  /** Os tipos que cabem no lugar escolhido. */
  families: readonly FlowBlockFamily[];
  initialFamily: FlowBlockFamily;
  onPick: (type: FlowNodeType) => void;
  onClose: () => void;
};

type ChoiceProps = {
  family: FlowBlockFamily;
  icon: IconName;
  title: string;
  description: string;
  onClick: () => void;
};

function Choice({ family, icon, title, description, onClick }: ChoiceProps) {
  return (
    <button className="palette-block" type="button" data-family={family} onClick={onClick}>
      <span className="palette-icon">
        <Icon name={icon} size={18} />
      </span>
      <span>
        <strong className="block">{title}</strong>
        <span className="tiny">{description}</span>
      </span>
    </button>
  );
}

/** A folha de onde se escolhe o que entra: um plugin de Trigger ou de Action, ou um Node. */
export function BlockPaletteSheet({
  title,
  families,
  initialFamily,
  onPick,
  onClose,
}: BlockPaletteSheetProps) {
  const [family, setFamily] = useState(initialFamily);

  return (
    <BottomSheet title={title} onClose={onClose}>
      {families.length === 1 ? null : (
        <Segmented
          kind="tabs"
          label="O que criar"
          value={family}
          onChange={setFamily}
          options={families.map((value) => ({ value, label: FAMILY_DISPLAYS[value].label }))}
        />
      )}
      <div className="palette">
        {family === "treatment"
          ? TREATMENT_NODES.map((choice) => (
              <Choice
                key={choice.type}
                {...choice}
                family="treatment"
                onClick={() => onPick(choice.type)}
              />
            ))
          : PLUGINS.filter((plugin) => plugin.family === family).map((plugin) => (
              <Choice key={plugin.type} {...plugin} onClick={() => onPick(plugin.type)} />
            ))}
      </div>
    </BottomSheet>
  );
}
