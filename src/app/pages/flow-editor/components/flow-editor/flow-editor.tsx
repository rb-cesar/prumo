import { ReactFlowProvider } from "@xyflow/react";
import { Icon } from "@/app/components/atoms/icon";
import { Notice } from "@/app/components/molecules/notice";
import { FAMILY_DISPLAYS } from "@/app/shared/flow-block-display";
import type { FlowBlockFamily } from "@/controllers/flow.controller";
import { BlockPaletteSheet } from "../block-palette-sheet";
import { BlockSheet } from "../block-sheet";
import { FlowCanvas } from "../flow-canvas";
import { FlowSettingsSheet } from "../flow-settings-sheet";
import { EditorHeader } from "./editor-header";
import { type FlowEditorProps, useFlowEditor } from "./use-flow-editor";

const LEGEND: ReadonlyArray<{ family: FlowBlockFamily; verb: string }> = [
  { family: "input", verb: "traz" },
  { family: "treatment", verb: "ajusta" },
  { family: "output", verb: "envia" },
];

function EditorScreen(props: FlowEditorProps) {
  const { flow } = props;
  const { state, view, controls, actions } = useFlowEditor(props);
  const { openBlock, palette } = view;

  return (
    <div className="flow-editor">
      <EditorHeader
        name={flow.name}
        stateText={view.stateText}
        isOn={view.isOn}
        isPaused={view.isPaused}
        canUndo={state.canUndo}
        onRename={controls.openSettings}
        onUndo={actions.undo}
        onToggle={() => void actions.toggleActive()}
      />
      <div className="flow-legend">
        {LEGEND.map(({ family, verb }) => (
          <span key={family} data-family={family}>
            <Icon name={FAMILY_DISPLAYS[family].icon} size={13} />
            <strong>{FAMILY_DISPLAYS[family].label}</strong> {verb}
          </span>
        ))}
      </div>

      <main className="flow-stage">
        <FlowCanvas
          blocks={view.blocks}
          edges={view.edges}
          onTapBlock={controls.tapBlock}
          onTapPort={controls.tapPort}
          onTapEdge={controls.tapEdge}
          onTapPane={controls.close}
          onMoveBlock={actions.moveBlock}
          onConnect={actions.connect}
          onDropPort={controls.openPaletteAt}
          onInsertInEdge={controls.openPaletteBetween}
          onRemoveEdge={actions.removeEdge}
        />
        {view.isEmpty ? (
          <div className="flow-blank">
            <h2 className="sheet-title">De onde vem a entrada?</h2>
            <p>Toque em Bloco para escolher o que começa o fluxo.</p>
          </div>
        ) : null}
        <Notice text={view.noticeText} />
      </main>

      <footer className="flow-footer">
        <button className="btn btn-secondary grow" type="button" onClick={controls.openPalette}>
          <Icon name="plus" />
          Bloco
        </button>
        <button
          className="btn btn-primary grow"
          type="button"
          disabled={state.isTesting}
          onClick={() => void actions.test()}
        >
          <Icon name="play" />
          Testar
        </button>
      </footer>

      {openBlock === null ? null : (
        <BlockSheet
          key={openBlock.view.id}
          block={openBlock.block}
          view={openBlock.view}
          problemText={openBlock.problemText}
          onChange={actions.changeBlock}
          onFillScript={() => actions.fillScript(openBlock.view.id)}
          onAddAfter={() => controls.openPaletteAfter(openBlock.view.id, openBlock.block.ports)}
          onRemove={() => actions.removeBlock(openBlock.view.id)}
          onClose={controls.close}
        />
      )}
      {palette === null ? null : (
        <BlockPaletteSheet
          {...palette}
          blockTypes={view.blockTypes}
          onPick={actions.pickBlock}
          onClose={controls.close}
        />
      )}
      {state.focus?.kind === "settings" ? (
        <FlowSettingsSheet flow={flow} onClose={controls.close} />
      ) : null}
    </div>
  );
}

/** O editor de um fluxo: o diagrama ocupa a tela, e o resto abre em folhas por cima. */
export function FlowEditor(props: FlowEditorProps) {
  return (
    <ReactFlowProvider>
      <EditorScreen {...props} />
    </ReactFlowProvider>
  );
}
