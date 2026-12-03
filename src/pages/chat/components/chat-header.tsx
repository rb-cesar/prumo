import { Icon } from "../../../shared/components/icon";

/** A barra do alto, com fundo próprio e a seta de voltar à esquerda do título (chat.md, BR-C12). */
export function ChatHeader({ onBack }: { onBack: () => void }) {
  return (
    <header className="chat-header">
      <button className="chat-back" type="button" aria-label="Voltar" onClick={onBack}>
        <Icon name="arrowLeft" size={24} />
      </button>
      <h1 className="chat-title">Chat</h1>
    </header>
  );
}
