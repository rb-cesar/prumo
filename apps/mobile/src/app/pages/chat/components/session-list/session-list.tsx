type SessionListProps = {
  sessions: Array<{ id: string; title: string; isOpen: boolean }>;
  onOpen: (sessionId: string) => void;
  onStart: () => void;
  onClose: () => void;
};

/** A lista lateral das conversas guardadas (BR-C13). */
export function SessionList({ sessions, onOpen, onStart, onClose }: SessionListProps) {
  return (
    <div className="chat-drawer" role="dialog" aria-modal="true" aria-label="Conversas">
      <button
        className="sheet-backdrop border-0"
        type="button"
        aria-label="Fechar"
        onClick={onClose}
      />
      <nav className="chat-drawer-panel">
        <button className="btn btn-primary" type="button" onClick={onStart}>
          Nova conversa
        </button>
        {sessions.length === 0 ? (
          <p className="small muted">Nenhuma conversa guardada ainda.</p>
        ) : (
          <ul>
            {sessions.map((session) => (
              <li key={session.id}>
                <button
                  className="chat-session"
                  type="button"
                  aria-current={session.isOpen}
                  onClick={() => onOpen(session.id)}
                >
                  {session.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </div>
  );
}
