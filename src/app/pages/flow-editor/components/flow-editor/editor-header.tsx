import { Icon } from "@/app/components/atoms/icon";
import { Switch } from "@/app/components/atoms/switch";
import { useGoBack } from "@/app/components/templates/screen";

type EditorHeaderProps = {
  name: string;
  /** "Desligado", "Ligado" ou por que está pausado. */
  stateText: string;
  isOn: boolean;
  isPaused: boolean;
  canUndo: boolean;
  onRename: () => void;
  onUndo: () => void;
  onToggle: () => void;
};

export function EditorHeader({
  name,
  stateText,
  isOn,
  isPaused,
  canUndo,
  onRename,
  onUndo,
  onToggle,
}: EditorHeaderProps) {
  const goBack = useGoBack("/flows");
  return (
    <header className="flow-header">
      <button className="back-button" type="button" aria-label="Voltar" onClick={goBack}>
        <Icon name="arrowLeft" size={24} />
      </button>
      <button className="flow-name" type="button" onClick={onRename}>
        <h1>{name}</h1>
        <span className="tiny">{stateText}</span>
      </button>
      <button
        className="back-button"
        type="button"
        aria-label="Desfazer"
        disabled={!canUndo}
        onClick={onUndo}
      >
        <Icon name="undo" />
      </button>
      <Switch label="Ligar fluxo" isOn={isOn} isPaused={isPaused} onToggle={onToggle} />
    </header>
  );
}
