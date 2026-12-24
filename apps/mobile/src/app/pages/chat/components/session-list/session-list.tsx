import { useCloseOnBack } from "@/app/components/molecules/close-on-back";
import type { SessionView } from "./session-list.mapper";

type SessionListProps = {
  sessions: SessionView[];
  onOpen: (sessionId: string) => void;
  onStart: () => void;
  onClose: () => void;
};

/** A lista lateral das conversas guardadas (BR-C13). */
export function SessionList({ sessions, onOpen, onStart, onClose }: SessionListProps) {
  useCloseOnBack(onClose);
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
                  <span>{session.title}</span>
                  <span className="small muted chat-session-when">{session.whenText}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </div>
  );
}
