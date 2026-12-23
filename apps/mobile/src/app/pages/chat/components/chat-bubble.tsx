import type { BubbleView } from "@/app/pages/chat/chat-page.mapper";

type ChatBubbleProps = { bubble: BubbleView; onRetry: () => void };

/** A frase da pessoa, com o que aconteceu com ela logo abaixo. */
export function ChatBubble({ bubble, onRetry }: ChatBubbleProps) {
  return (
    <div className="chat-turn">
      <p className="chat-bubble">{bubble.phrase}</p>
      {bubble.status === "sending" ? (
        <span className="chat-typing" role="status" aria-label="Lendo a frase">
          <span />
          <span />
          <span />
        </span>
      ) : null}
      {bubble.failureText === null ? null : (
        <div className="chat-alert" data-tone="neg" role="alert">
          {bubble.failureText}{" "}
          <button className="link" type="button" onClick={onRetry}>
            Tentar de novo
          </button>
        </div>
      )}
      {bubble.outcomeText === null ? null : <p className="small muted">{bubble.outcomeText}</p>}
    </div>
  );
}
