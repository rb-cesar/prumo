import { Icon } from "@/app/components/atoms/icon";
import { Switch } from "@/app/components/atoms/switch";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import type { FlowBlockView } from "@/app/shared/flow-block-display";
import type { FlowNode, InspectedBlock } from "@/controllers/flow.controller";
import { ScriptEditor } from "../script-editor";
import { useBlockSheet } from "./use-block-sheet";
import { WordField } from "./word-field";

type BlockSheetProps = {
  block: InspectedBlock;
  view: FlowBlockView;
  /** O que falta neste bloco para o fluxo funcionar. */
  problemText: string | null;
  onChange: (node: FlowNode) => void;
  /** Põe no script o que falta entregar. */
  onFillScript: () => void;
  onAddAfter: () => void;
  onRemove: () => void;
  onClose: () => void;
};

/** Os ajustes de um bloco: a frase com as palavras que se tocam ou, no script, o código. */
export function BlockSheet({
  block,
  view,
  problemText,
  onChange,
  onFillScript,
  onAddAfter,
  onRemove,
  onClose,
}: BlockSheetProps) {
  const sheet = useBlockSheet(view.phrase);
  const { openWord } = sheet.view;
  const { node, script } = block;

  return (
    <BottomSheet title={view.title} onClose={onClose}>
      {problemText === null ? null : <p className="flow-problem">{problemText}</p>}
      {node.type === "script" && script !== null ? (
        <ScriptEditor
          body={node.settings.body}
          script={script}
          onChange={(body) => onChange({ ...node, settings: { ...node.settings, body } })}
          onFill={onFillScript}
        />
      ) : (
        <>
          <p className="small muted">
            {view.enters.label} {view.enters.text}
          </p>
          <p className="phrase">
            {view.phrase.map((part, index) =>
              part.kind === "text" ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: os pedaços de uma frase não mudam de lugar
                <span key={index}>{part.text}</span>
              ) : (
                <button
                  key={part.key}
                  className="phrase-word"
                  type="button"
                  aria-expanded={part.key === openWord?.key}
                  data-missing={part.isMissing}
                  onClick={() => sheet.actions.toggleWord(part.key)}
                >
                  {part.text}
                </button>
              ),
            )}
          </p>
          {openWord === null ? null : (
            <div className="stack">
              <div className="chip-row">
                {openWord.options.map((option) => (
                  <button
                    key={option.label}
                    className="filter-chip"
                    type="button"
                    aria-pressed={option.isSelected}
                    onClick={() => onChange(option.choice)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {openWord.field === null ? null : (
                <WordField
                  key={openWord.field.kind + openWord.key}
                  field={openWord.field}
                  onChoose={onChange}
                />
              )}
            </div>
          )}
        </>
      )}

      {block.family === "output" ? (
        <div className="row between">
          <span className="small">
            Pedir meu ok antes
            {block.alwaysAsksApproval ? (
              <span className="tiny block">
                Sempre ligado: o valor passou por um script antes de chegar aqui.
              </span>
            ) : null}
          </span>
          <Switch
            label="Pedir meu ok antes"
            isOn={block.asksApproval}
            isDisabled={block.alwaysAsksApproval}
            onToggle={() => onChange({ ...node, asksFirst: !node.asksFirst })}
          />
        </div>
      ) : null}

      <div className="row">
        {block.family === "output" ? null : (
          <button className="btn btn-primary grow" type="button" onClick={onAddAfter}>
            <Icon name="plus" />
            Adicionar depois
          </button>
        )}
        <button
          className={`btn btn-secondary ${block.family === "output" ? "grow" : ""}`}
          type="button"
          onClick={onRemove}
        >
          <Icon name="trash" />
          Apagar
        </button>
      </div>
    </BottomSheet>
  );
}
