import { useState } from "react";
import { Icon } from "@/app/components/atoms/icon";
import { Segmented } from "@/app/components/molecules/segmented";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { BLOCK_DISPLAYS, FAMILY_DISPLAYS } from "@/app/shared/flow-block-display";
import type { FlowBlockFamily, FlowNodeType } from "@/controllers/flow.controller";

type BlockPaletteSheetProps = {
  title: string;
  blockTypes: ReadonlyArray<{ type: FlowNodeType; family: FlowBlockFamily }>;
  /** Os tipos que cabem no lugar escolhido. */
  families: readonly FlowBlockFamily[];
  initialFamily: FlowBlockFamily;
  onPick: (type: FlowNodeType) => void;
  onClose: () => void;
};

/** A folha de onde se tira um bloco novo. */
export function BlockPaletteSheet({
  title,
  blockTypes,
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
          label="Tipo de bloco"
          value={family}
          onChange={setFamily}
          options={families.map((value) => ({ value, label: FAMILY_DISPLAYS[value].label }))}
        />
      )}
      <div className="palette">
        {blockTypes
          .filter((block) => block.family === family)
          .map(({ type }) => {
            const { title: blockTitle, icon, source } = BLOCK_DISPLAYS[type];
            return (
              <button
                key={type}
                className="palette-block"
                type="button"
                data-family={family}
                onClick={() => onPick(type)}
              >
                <span className="palette-icon">
                  <Icon name={icon} size={18} />
                </span>
                <span>
                  <span className="tiny block">{source}</span>
                  <strong>{blockTitle}</strong>
                </span>
              </button>
            );
          })}
      </div>
    </BottomSheet>
  );
}
