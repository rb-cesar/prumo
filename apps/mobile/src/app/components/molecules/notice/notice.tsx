/** Um recado curto por cima da tela. `null` não mostra nada, e o lugar dele não ocupa espaço. */
export function Notice({ text }: { text: string | null }) {
  return (
    <p className={text === null ? "sr-only" : "toast toast-notice"} role="status">
      {text}
    </p>
  );
}
