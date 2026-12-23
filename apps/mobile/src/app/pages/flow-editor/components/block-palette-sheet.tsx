import { useState } from "react";
import type { FlowBlockFamily, FlowNodeType } from "trama-engine/editor";
import { Icon, type IconName } from "@/app/components/atoms/icon";
import { Segmented } from "@/app/components/molecules/segmented";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import {
  BLOCK_DISPLAYS,
  FAMILY_DISPLAYS,
  PLUGINS,
  type PluginDisplay,
} from "@/app/shared/flow-block-displays";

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
  /** O plugin que tem mais de uma opção e foi aberto. */
  const [openPlugin, setOpenPlugin] = useState<PluginDisplay | null>(null);

  const pick = (plugin: PluginDisplay) => {
    const [only, ...others] = plugin.types;
    if (only !== undefined && others.length === 0) onPick(only);
    else setOpenPlugin(plugin);
  };

  return (
    <BottomSheet title={openPlugin?.title ?? title} onClose={onClose}>
      {families.length === 1 || openPlugin !== null ? null : (
        <Segmented
          kind="tabs"
          label="O que criar"
          value={family}
          onChange={setFamily}
          options={families.map((value) => ({ value, label: FAMILY_DISPLAYS[value].label }))}
        />
      )}
      <div className="palette">
        {openPlugin !== null ? (
          openPlugin.types.map((type) => (
            <Choice
              key={type}
              family={openPlugin.family}
              icon={openPlugin.icon}
              title={BLOCK_DISPLAYS[type].title}
              description={openPlugin.description}
              onClick={() => onPick(type)}
            />
          ))
        ) : family === "treatment" ? (
          <Choice
            family="treatment"
            icon="code"
            title="Node"
            description="trata os dados com o seu código"
            onClick={() => onPick("node")}
          />
        ) : (
          PLUGINS.filter((plugin) => plugin.family === family).map((plugin) => (
            <Choice key={plugin.id} {...plugin} onClick={() => pick(plugin)} />
          ))
        )}
      </div>
    </BottomSheet>
  );
}
