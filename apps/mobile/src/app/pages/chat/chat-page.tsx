import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LoadError } from "@/app/components/molecules/load-error";
import { MODE_PLACEHOLDERS } from "@/app/pages/chat/chat-mode";
import { ChatBubble } from "@/app/pages/chat/components/chat-bubble";
import { ChatHeader } from "@/app/pages/chat/components/chat-header";
import { Composer } from "@/app/pages/chat/components/composer";
import { ExpenseCard } from "@/app/pages/chat/components/expense-card";
import { SavedNotice } from "@/app/pages/chat/components/saved-notice";
import { SessionList } from "@/app/pages/chat/components/session-list";
import { TaskCard } from "@/app/pages/chat/components/task-card";
import { useChatPage } from "./use-chat-page";

const EXAMPLE_PHRASES = ["paguei 45 no mercado", "gastei 15 num sorvete e 40 no cinema"];

/** Rola até o fim quando entra um balão, um cartão ou um aviso. */
function useFollowNewContent(itemCount: number, noticeText: string | null) {
  const feedRef = useRef<HTMLElement>(null);
  const previousCount = useRef(0);

  useEffect(() => {
    const feed = feedRef.current;
    const grew = previousCount.current > 0 && itemCount > previousCount.current;
    previousCount.current = itemCount;
    if (feed !== null && (grew || noticeText !== null)) feed.scrollTop = feed.scrollHeight;
  }, [itemCount, noticeText]);

  return feedRef;
}

export function ChatPage() {
  const { state, view, controls, actions } = useChatPage();
  const navigate = useNavigate();
  const location = useLocation();
  const feedRef = useFollowNewContent(
    (view?.bubbles ?? []).reduce((total, bubble) => total + 1 + (bubble.found?.length ?? 0), 0) +
      (view?.cardCount ?? 0),
    view?.notice?.text ?? null,
  );

  /** Volta para a tela de onde a pessoa veio; se o app abriu direto no chat, vai para Hoje. */
  function goBack() {
    if (location.key === "default") navigate("/", { replace: true });
    else navigate(-1);
  }

  return (
    <div className="chat-screen">
      <ChatHeader onBack={goBack} onOpenSessions={controls.openList} />

      <main className="chat-feed" ref={feedRef}>
        {state.status === "loading" ? <p className="small muted">Carregando…</p> : null}
        {state.status === "error" ? (
          <LoadError title="Não foi possível abrir o chat" onReload={controls.reload} />
        ) : null}

        {view === null ? null : (
          <>
            {view.isEmpty ? (
              <div className="chat-welcome">
                <span className="chip" data-tone="near">
                  {view.engineLabel}
                </span>
                <div className="empty">
                  <strong>Diga o que você gastou ou precisa fazer</strong>
                  Escreva ou use o microfone do teclado. Nada é gravado antes de você confirmar.
                </div>
                {EXAMPLE_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    className="chat-example"
                    type="button"
                    onClick={() => actions.send(phrase)}
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            ) : null}

            {view.bubbles.map((bubble) => (
              <ChatBubble key={bubble.id} bubble={bubble} onRetry={actions.retry} />
            ))}

            {view.didNotUnderstand ? (
              <div className="chat-card" role="status">
                <strong>Ainda não sei fazer isso</strong>
                <p className="muted">
                  Por enquanto eu registro gastos e tarefas. Escreva assim: "paguei 45 no mercado"
                  ou "preciso ligar para o banco amanhã".
                </p>
              </div>
            ) : null}

            {view.hasPlan ? (
              <>
                <h2 className="chat-plan-title">Confira antes de gravar</h2>
                <ul className="stack">
                  {view.expenseCards.map((card) => (
                    <ExpenseCard
                      key={card.id}
                      card={card}
                      envelopeOptions={view.envelopeOptions}
                      startsOpen={view.cardCount === 1}
                      onToggle={actions.toggleExpense}
                      onChange={actions.changeCard}
                    />
                  ))}
                  {view.taskCards.map((card) => (
                    <TaskCard
                      key={card.id}
                      card={card}
                      startsOpen={view.cardCount === 1}
                      onToggle={actions.toggleTask}
                      onChange={actions.changeCard}
                    />
                  ))}
                </ul>
                {view.unsupportedPieces.map((piece) => (
                  <p key={piece} className="chat-alert" data-tone="near">
                    Ainda não sei fazer: "{piece}".
                  </p>
                ))}
                {view.leftOutText === null ? null : (
                  <p className="chat-alert" data-tone="near">
                    <strong>Atenção:</strong> há valor na sua frase que não está em nenhum cartão:{" "}
                    {view.leftOutText}.
                  </p>
                )}
              </>
            ) : null}

            {view.saved === null ? null : <SavedNotice saved={view.saved} />}

            {view.notice === null ? null : (
              <p className="chat-alert" data-tone={view.notice.tone} role="alert">
                {view.notice.text}
              </p>
            )}
          </>
        )}
      </main>

      {view?.hasPlan ? (
        <div className="chat-plan-actions">
          <button className="btn btn-secondary" type="button" onClick={actions.cancel}>
            Cancelar
          </button>
          <button
            className="btn btn-primary grow"
            type="button"
            disabled={!view.canConfirm}
            onClick={() => void actions.confirm()}
          >
            {view.confirmText}
          </button>
        </div>
      ) : null}

      <Composer
        text={state.text}
        mode={state.mode}
        onChooseMode={controls.choose}
        placeholder={
          view?.hasPlan && state.mode === "create"
            ? "Acrescente outro pedido"
            : MODE_PLACEHOLDERS[state.mode]
        }
        isSending={state.isSending}
        onChange={controls.write}
        onSend={() => actions.send()}
        onStop={actions.stop}
      />

      {state.isListOpen ? (
        <SessionList
          sessions={view?.sessions ?? []}
          onOpen={controls.openSession}
          onStart={controls.startSession}
          onClose={controls.closeList}
        />
      ) : null}
    </div>
  );
}
