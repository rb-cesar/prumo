import { ReactFlowProvider } from "@xyflow/react";
import type { FlowBlockFamily } from "trama-engine/editor";
import { Icon } from "@/app/components/atoms/icon";
import { useCloseOnBack } from "@/app/components/molecules/close-on-back";
import { Notice } from "@/app/components/molecules/notice";
import { FAMILY_DISPLAYS } from "@/app/shared/flow-block-displays";
import { BlockPaletteSheet } from "../block-palette-sheet";
import { BlockSheet } from "../block-sheet";
import { FlowCanvas } from "../flow-canvas";
import { FlowSettingsSheet } from "../flow-settings-sheet";
import { TestSheet } from "../test-sheet";
import { EditorHeader } from "./editor-header";
import { type FlowEditorProps, useFlowEditor } from "./use-flow-editor";

const LEGEND: readonly FlowBlockFamily[] = ["input", "treatment", "output"];

function EditorScreen(props: FlowEditorProps) {
  const { flow } = props;
  const { state, view, controls, actions } = useFlowEditor(props);
  const { sheet, palette } = view;
  const { focus } = state;
  // Ligar dois Nodes e o fio escolhido não têm folha: o voltar desfaz a escolha.
  useCloseOnBack(controls.close, focus?.kind === "linking" || focus?.kind === "edge");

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
        {LEGEND.map((family) => (
          <span key={family} data-family={family}>
            <Icon name={FAMILY_DISPLAYS[family].icon} size={13} />
            <strong>{FAMILY_DISPLAYS[family].label}</strong> {FAMILY_DISPLAYS[family].verb}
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
          onAddAfter={controls.addAfter}
          onRemoveEdge={actions.removeEdge}
        />
        {view.isEmpty ? (
          <div className="flow-blank">
            <h2 className="sheet-title">O que começa o fluxo?</h2>
            <p>Toque em Node e escolha um Trigger.</p>
          </div>
        ) : null}
        <Notice text={view.noticeText} />
      </main>

      <footer className="flow-footer">
        <button className="btn btn-secondary grow" type="button" onClick={controls.openPalette}>
          <Icon name="plus" />
          Node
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
        {view.canRun ? (
          <button
            className="btn btn-primary grow"
            type="button"
            disabled={state.isRunning}
            onClick={() => void actions.run()}
          >
            <Icon name="play" />
            Rodar
          </button>
        ) : null}
      </footer>

      {sheet === null ? null : (
        <BlockSheet
          key={sheet.view.id}
          block={sheet.block}
          view={sheet.view}
          diagram={sheet.diagram}
          context={view.context}
          isNew={sheet.isNew}
          problemText={sheet.problemText}
          onChange={actions.editBlock}
          onSave={actions.saveBlock}
          onRemove={() => actions.removeBlock(sheet.view.id)}
          runs={view.runs}
          isRunning={state.isRunning}
          onRunUntil={() => void actions.run(sheet.view.id)}
          onClose={controls.close}
        />
      )}
      {palette === null ? null : (
        <BlockPaletteSheet {...palette} onPick={actions.pickBlock} onClose={controls.close} />
      )}
      {focus?.kind === "test" ? (
        <TestSheet
          diagram={focus.diagram}
          steps={focus.steps}
          onRepeat={() => void actions.test()}
          onClose={controls.close}
        />
      ) : null}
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
