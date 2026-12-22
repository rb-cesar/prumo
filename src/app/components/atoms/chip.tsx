export type ChipView = { text: string; tone: "neg" | "near" | "pos" | "steel" | null };

export function Chip({ text, tone }: ChipView) {
  return (
    <span className="chip" data-tone={tone ?? undefined}>
      {text}
    </span>
  );
}
