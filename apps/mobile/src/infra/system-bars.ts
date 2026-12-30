import { SystemBars, SystemBarsStyle } from "@capacitor/core";

/**
 * Acerta a cor dos ícones das barras do sistema (hora, bateria, navegação) com o tema do app. `system`
 * deixa o celular decidir.
 */
export function paintSystemBars(theme: "system" | "light" | "dark"): void {
  const styles = {
    system: SystemBarsStyle.Default,
    light: SystemBarsStyle.Light,
    dark: SystemBarsStyle.Dark,
  };
  SystemBars.setStyle({ style: styles[theme] }).catch((error: unknown) => console.error(error));
}
