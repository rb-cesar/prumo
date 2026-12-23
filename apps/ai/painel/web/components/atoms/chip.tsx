export function Chip({ label, tone }: { label: string; tone?: string }) {
  return (
    <span className="chip" data-tone={tone}>
      {label}
    </span>
  );
}
