import { Icon } from "./icon";

type CheckButtonProps = { label: string; isChecked: boolean; onClick: () => void };

/** O círculo que fecha e reabre uma tarefa. */
export function CheckButton({ label, isChecked, onClick }: CheckButtonProps) {
  return (
    <button className="check-button" type="button" aria-label={label} onClick={onClick}>
      <span className="check" data-checked={isChecked}>
        <Icon name="check" size={16} />
      </span>
    </button>
  );
}
