import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useServicesController } from "../../../controllers/_controller.context";
import type { PlanDrafterEngine } from "../../../schemas/chat-request.schema";
import { Icon } from "../../components/icon";
import { ChatHeader } from "./components/chat-header";
import { Composer } from "./components/composer";
import { ExpenseCard } from "./components/expense-card";
import { TaskCard } from "./components/task-card";
import { type ChatNotice, useChatPage } from "./hooks/use-chat-page";

const EXAMPLE_PHRASES = ["paguei 45 no mercado", "gastei 15 num sorvete e 40 no cinema"];

const ENGINE_LABELS: Record<PlanDrafterEngine, string> = {
  rules: "Motor provisório: só frases simples de gasto",
  "trained-model": "IA em teste: modelo treinado",
};

const replyTimeText = (seconds: number) =>
  `IA em teste · respondeu em ${seconds.toFixed(1).replace(".", ",")} s`;

const NOTICE_TEXTS: Record<ChatNotice, string> = {
  "drafter-failed": "Não consegui montar o plano. Nada foi gravado; tente de novo.",
  "cannot-change-plan":
    'Não entendi como um gasto ou uma tarefa nova, e ainda não sei corrigir conversando. Para mudar um cartão, toque em "Ajustar".',
  "not-saved": "Não foi possível gravar. Nada foi gravado.",
};

/** Rola até o fim quando entram cartões num plano que já estava na tela, ou quando surge um aviso. */
function useFollowNewContent(cardCount: number, notice: ChatNotice | null) {
  const feedRef = useRef<HTMLElement>(null);
  const previousCardCount = useRef(0);

  useEffect(() => {
    const feed = feedRef.current;
    const addedToThePlan = previousCardCount.current > 0 && cardCount > previousCardCount.current;
    previousCardCount.current = cardCount;
    if (feed !== null && (addedToThePlan || notice !== null)) feed.scrollTop = feed.scrollHeight;
  }, [cardCount, notice]);

  return feedRef;
}

export function ChatPage() {
  const { state, actions } = useChatPage(useServicesController());
  const navigate = useNavigate();
  const location = useLocation();

  /** Volta para a tela de onde a pessoa veio; se o app abriu direto no chat, vai para Hoje. */
  function goBack() {
    if (location.key === "default") navigate("/", { replace: true });
    else navigate(-1);
  }

  const isReady = state.status === "ready";
  const usesTrainedModel = state.status === "ready" && state.engine === "trained-model";
  const cardCount = state.status === "ready" ? state.cardCount : 0;
  const notice = state.status === "ready" ? state.notice : null;
  const feedRef = useFollowNewContent(cardCount, notice);
  const hasPlan = isReady && state.cardCount > 0;
  const isEmpty = isReady && state.phrases.length === 0 && state.saved === null;
  const didNotUnderstand = isReady && !hasPlan && state.unsupportedPieces.length > 0;
  const confirmText =
    isReady && state.markedCount > 0
      ? `Confirmar ${state.markedCount} de ${state.cardCount}`
      : "Nada marcado";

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

        {isEmpty ? (
          <div className="chat-welcome">
            <span className="chip" data-tone="near">
              {ENGINE_LABELS[state.status === "ready" ? state.engine : "rules"]}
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

        {isReady
          ? state.phrases.map((phrase, position) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a lista só cresce no fim, e frases podem repetir
              <p key={position} className="chat-bubble">
                {phrase}
              </p>
            ))
          : null}

        {didNotUnderstand ? (
          <div className="chat-card" role="status">
            <strong>Ainda não sei fazer isso</strong>
            <p className="muted">
              Por enquanto eu registro gastos e tarefas. Escreva assim: "paguei 45 no mercado" ou
              "preciso ligar para o banco amanhã".
            </p>
          </div>
        ) : null}

        {hasPlan ? (
          <>
            <h2 className="chat-plan-title">Confira antes de gravar</h2>
            <ul className="stack">
              {state.cards.map((card) => (
                <ExpenseCard
                  key={card.id}
                  card={card}
                  envelopeOptions={state.envelopeOptions}
                  startsOpen={state.cardCount === 1}
                  onToggle={actions.toggleCard}
                  onChange={actions.changeCard}
                />
              ))}
              {state.taskCards.map((card) => (
                <TaskCard
                  key={card.id}
                  card={card}
                  startsOpen={state.cardCount === 1}
                  onToggle={actions.toggleTaskCard}
                  onChange={actions.changeTaskCard}
                />
              ))}
            </ul>
            {state.unsupportedPieces.map((piece) => (
              <p key={piece} className="chat-alert" data-tone="near">
                Ainda não sei fazer: "{piece}".
              </p>
            ))}
            {state.leftOutAmountTexts.length === 0 ? null : (
              <p className="chat-alert" data-tone="near">
                <strong>Atenção:</strong> há valor na sua frase que não está em nenhum cartão:{" "}
                {state.leftOutAmountTexts.join(", ")}.
              </p>
            )}
          </>
        ) : null}

        {isReady && state.saved !== null ? (
          <>
            <div className="chat-saved" role="status">
              <Icon name="check" size={22} />
              <div>
                <strong>{state.saved.title}</strong>
                {state.saved.lines.map((line, position) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa, e linhas podem repetir
                  <div key={position} className="small">
                    {line}
                  </div>
                ))}
              </div>
            </div>
            <p className="small muted">{state.saved.undoHint}</p>
          </>
        ) : null}

        {usesTrainedModel && state.isDrafting ? (
          <p className="small muted" role="status">
            Lendo a frase… a primeira pode demorar, porque o modelo ainda está sendo carregado.
          </p>
        ) : null}

        {usesTrainedModel && state.lastReplySeconds !== null ? (
          <p className="small muted">{replyTimeText(state.lastReplySeconds)}</p>
        ) : null}

        {isReady && state.notice !== null ? (
          <p className="chat-alert" data-tone="neg" role="alert">
            {NOTICE_TEXTS[state.notice]}
            {usesTrainedModel && state.drafterFailureReason !== null
              ? ` Motivo (teste): ${state.drafterFailureReason}`
              : null}
          </p>
        ) : null}
      </main>

      {hasPlan ? (
        <div className="chat-plan-actions">
          <button className="btn btn-secondary" type="button" onClick={actions.cancel}>
            Cancelar
          </button>
          <button
            className="btn btn-primary grow"
            type="button"
            disabled={state.markedCount === 0 || state.isSaving}
            onClick={() => void actions.confirm()}
          >
            {confirmText}
          </button>
        </div>
      ) : null}

      <Composer
        placeholder={
          hasPlan ? "Acrescente outro pedido" : "Escreva o que você gastou ou precisa fazer"
        }
        isBusy={!isReady || state.isDrafting || state.isSaving}
        onSend={actions.send}
      />
    </div>
  );
}
