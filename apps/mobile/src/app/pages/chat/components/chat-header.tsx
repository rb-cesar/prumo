import { Icon } from "@/app/components/atoms/icon";

type ChatHeaderProps = { onBack: () => void; onOpenSessions: () => void };

/** A barra do alto, com fundo próprio e a seta de voltar à esquerda do título (chat.md, BR-C12). */
export function ChatHeader({ onBack, onOpenSessions }: ChatHeaderProps) {
  return (
    <header className="chat-header">
      <button className="chat-back" type="button" aria-label="Voltar" onClick={onBack}>
        <Icon name="arrowLeft" size={24} />
      </button>
      <h1 className="chat-title">Chat</h1>
      <button
        className="chat-back chat-open-list"
        type="button"
        aria-label="Conversas"
        onClick={onOpenSessions}
      >
        <Icon name="history" size={22} />
      </button>
    </header>
  );
}
