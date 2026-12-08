import type { HistoryTab } from "@/app/pages/history/use-history-page";

const VIEWS: Array<{ value: HistoryTab; label: string }> = [
  { value: "months", label: "Meses" },
  { value: "cycles", label: "Ciclos" },
  { value: "timeline", label: "Cronologia" },
];

type ViewTabsProps = { value: HistoryTab; onChange: (view: HistoryTab) => void };

export function ViewTabs({ value, onChange }: ViewTabsProps) {
  return (
    <div className="segmented" role="tablist" aria-label="Tipo de histórico">
      {VIEWS.map((view) => (
        <button
          key={view.value}
          className="segment"
          type="button"
          role="tab"
          aria-selected={view.value === value}
          onClick={() => onChange(view.value)}
        >
          {view.label}
        </button>
      ))}
    </div>
  );
}
