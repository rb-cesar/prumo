import { Segmented } from "@/app/components/molecules/segmented";
import { BottomSheet } from "@/app/components/organisms/bottom-sheet";
import { DARK_PALETTES, THEMES, useAppearanceStore } from "@/stores/appearance.store";

/** A escolha do tema e, para o escuro, das cores. */
export function AppearanceSheet({ onClose }: { onClose: () => void }) {
  const theme = useAppearanceStore((state) => state.theme);
  const chooseTheme = useAppearanceStore((state) => state.chooseTheme);
  const darkPalette = useAppearanceStore((state) => state.darkPalette);
  const chooseDarkPalette = useAppearanceStore((state) => state.chooseDarkPalette);

  return (
    <BottomSheet title="Aparência" onClose={onClose}>
      <Segmented
        label="Tema"
        kind="choice"
        options={[...THEMES]}
        value={theme}
        onChange={chooseTheme}
      />
      {theme === "light" ? null : (
        <>
          <p className="small muted">Cores do tema escuro</p>
          <Segmented
            label="Cores do tema escuro"
            kind="choice"
            options={[...DARK_PALETTES]}
            value={darkPalette}
            onChange={chooseDarkPalette}
          />
        </>
      )}
    </BottomSheet>
  );
}
