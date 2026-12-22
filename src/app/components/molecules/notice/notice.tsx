/** Um recado curto por cima da tela. `null` não mostra nada. */
export function Notice({ text }: { text: string | null }) {
  return (
    <div role="status">{text === null ? null : <p className="toast toast-notice">{text}</p>}</div>
  );
}
