import type { BubbleView } from "@/app/pages/chat/chat-page.mapper";
import { LookupResults } from "@/app/pages/chat/components/lookup-results";
import { Thinking } from "@/app/pages/chat/components/thinking";

type ChatBubbleProps = { bubble: BubbleView; onRetry: () => void };

/** A frase da pessoa, com o que aconteceu com ela logo abaixo. */
export function ChatBubble({ bubble, onRetry }: ChatBubbleProps) {
  return (
    <div className="chat-turn">
      <p className="chat-bubble">{bubble.phrase}</p>
      {bubble.showsSteps && bubble.status !== "failed" ? (
        <Thinking mode={bubble.mode} step={bubble.step} isDone={bubble.status === "sent"} />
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
      {bubble.mode === "create" || bubble.found === null ? null : (
        <div className="chat-results">
          <LookupResults mode={bubble.mode} found={bubble.found} changes={bubble.changes} />
        </div>
      )}
    </div>
  );
}
