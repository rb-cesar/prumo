import { Segmented } from "@/app/components/molecules/segmented";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { DARK_PALETTES, useAppearanceStore } from "@/stores/appearance.store";

/** A escolha da paleta do tema escuro. */
export function AppearanceSheet({ onClose }: { onClose: () => void }) {
  const darkPalette = useAppearanceStore((state) => state.darkPalette);
  const choose = useAppearanceStore((state) => state.chooseDarkPalette);

  return (
    <BottomSheet title="Tema escuro" onClose={onClose}>
      <Segmented
        label="Cores do tema escuro"
        kind="choice"
        options={[...DARK_PALETTES]}
        value={darkPalette}
        onChange={choose}
      />
      <p className="small muted">
        Vale quando o celular está no tema escuro. O tema claro não muda.
      </p>
    </BottomSheet>
  );
}
