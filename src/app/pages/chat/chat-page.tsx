import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChatHeader } from "@/app/pages/chat/components/chat-header";
import { Composer } from "@/app/pages/chat/components/composer";
import { ExpenseCard } from "@/app/pages/chat/components/expense-card";
import { SavedNotice } from "@/app/pages/chat/components/saved-notice";
import { TaskCard } from "@/app/pages/chat/components/task-card";
import { useChatPage } from "./use-chat-page";

const EXAMPLE_PHRASES = ["paguei 45 no mercado", "gastei 15 num sorvete e 40 no cinema"];

/** Rola até o fim quando entram cartões num plano que já estava na tela, ou quando surge um aviso. */
function useFollowNewContent(cardCount: number, noticeText: string | null) {
  const feedRef = useRef<HTMLElement>(null);
  const previousCardCount = useRef(0);

  useEffect(() => {
    const feed = feedRef.current;
    const addedToThePlan = previousCardCount.current > 0 && cardCount > previousCardCount.current;
    previousCardCount.current = cardCount;
    if (feed !== null && (addedToThePlan || noticeText !== null)) {
      feed.scrollTop = feed.scrollHeight;
    }
  }, [cardCount, noticeText]);

  return feedRef;
}

export function ChatPage() {
  const { state, view, actions } = useChatPage();
  const navigate = useNavigate();
  const location = useLocation();
  const feedRef = useFollowNewContent(view?.cardCount ?? 0, view?.noticeText ?? null);
  const hasPlan = view?.hasPlan ?? false;

  /** Volta para a tela de onde a pessoa veio; se o app abriu direto no chat, vai para Hoje. */
  function goBack() {
    if (location.key === "default") navigate("/", { replace: true });
    else navigate(-1);
  }

  return (
    <div className="chat-screen">
      <ChatHeader onBack={goBack} />

      <main className="chat-feed" ref={feedRef}>
        {state.status === "loading" ? <p className="small muted">Carregando…</p> : null}
        {state.status === "error" ? (
          <div className="card">
            <div className="empty">
              <strong>Não foi possível abrir o chat</strong>
              Feche e abra o app de novo.
            </div>
          </div>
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
                    onClick={() => void actions.send(phrase)}
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            ) : null}

            {view.phrases.map((phrase, position) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a lista só cresce no fim, e frases podem repetir
              <p key={position} className="chat-bubble">
                {phrase}
              </p>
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
                  {view.cards.map((card) => (
                    <ExpenseCard
                      key={card.id}
                      card={card}
                      envelopeOptions={view.envelopeOptions}
                      startsOpen={view.cardCount === 1}
                      onToggle={actions.toggleCard}
                      onChange={actions.changeCard}
                    />
                  ))}
                  {view.taskCards.map((card) => (
                    <TaskCard
                      key={card.id}
                      card={card}
                      startsOpen={view.cardCount === 1}
                      onToggle={actions.toggleTaskCard}
                      onChange={actions.changeTaskCard}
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

            {view.isReadingPhrase ? (
              <p className="small muted" role="status">
                Lendo a frase… a primeira pode demorar, porque o modelo ainda está sendo carregado.
              </p>
            ) : null}

            {view.replyTimeText === null ? null : (
              <p className="small muted">{view.replyTimeText}</p>
            )}

            {view.noticeText === null ? null : (
              <p className="chat-alert" data-tone="neg" role="alert">
                {view.noticeText}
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
        placeholder={
          hasPlan ? "Acrescente outro pedido" : "Escreva o que você gastou ou precisa fazer"
        }
        isBusy={view === null || view.isBusy}
        onSend={actions.send}
      />
    </div>
  );
}
