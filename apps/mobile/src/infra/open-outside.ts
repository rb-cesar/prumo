/*
 * Abre um endereço de fora do app. No celular, o Capacitor desvia para o navegador do sistema, que é
 * onde o Google aceita o login.
 */
export function openOutside(url: string): void {
  window.location.assign(url);
}
