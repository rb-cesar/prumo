type DataChipProps = {
  name: string;
  /** O dado não chega, ou chega de outro tipo. */
  isWrong?: boolean;
  onRemove?: () => void;
};

/** Um dado que vem do Node anterior. */
export function DataChip({ name, isWrong, onRemove }: DataChipProps) {
  return (
    <span className="data-chip" data-wrong={isWrong || undefined}>
      {name}
      {onRemove === undefined ? null : (
        <button type="button" aria-label={`Tirar ${name}`} onClick={onRemove}>
          ×
        </button>
      )}
    </span>
  );
}
