type OptionChipsProps<Value extends string> = {
  label: string;
  options: ReadonlyArray<{ value: Value; label: string }>;
  value: Value;
  onChange: (value: Value) => void;
};

/** Uma escolha entre poucas opções curtas, como os filtros de uma lista. */
export function OptionChips<Value extends string>({
  label,
  options,
  value,
  onChange,
}: OptionChipsProps<Value>) {
  return (
    <fieldset className="chip-row m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <button
          key={option.value}
          className="filter-chip"
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
