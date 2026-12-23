type SwitchProps = {
  label: string;
  isOn: boolean;
  onToggle: () => void;
  /** Ligado, mas sem funcionar por enquanto. */
  isPaused?: boolean;
  isDisabled?: boolean;
};

export function Switch({
  label,
  isOn,
  onToggle,
  isPaused = false,
  isDisabled = false,
}: SwitchProps) {
  return (
    <button
      className="switch"
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={label}
      data-paused={isPaused}
      disabled={isDisabled}
      onClick={onToggle}
    >
      <span className="switch-track">
        <span className="switch-knob" />
      </span>
    </button>
  );
}
