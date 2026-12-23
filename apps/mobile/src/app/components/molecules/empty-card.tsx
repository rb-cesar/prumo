export type EmptyText = { title: string; hint: string };

/** O que uma lista mostra quando não há nada nela, ou quando não deu para ler. */
export function EmptyCard({ title, hint }: EmptyText) {
  return (
    <div className="card">
      <div className="empty">
        <strong>{title}</strong>
        {hint}
      </div>
    </div>
  );
}
