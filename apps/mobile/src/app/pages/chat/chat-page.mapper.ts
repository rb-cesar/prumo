import { Money } from "@prumo/shared/helpers/money";
import type {
  ChatBoard,
  ChatChanges,
  ChatMode,
  ChatPlan,
  ChatSessionResponse,
  FoundItem,
} from "@prumo/shared/schemas/chat.schema";
import { failureMapper } from "@/app/shared/failure.mapper";
import type { OutgoingPhrase } from "@/stores/chat.store";

export type BubbleView = {
  id: string;
  phrase: string;
  status: OutgoingPhrase["status"];
  /** "Gravado: Mercado R$ 45,00", nas frases que já saíram do plano. */
  outcomeText: string | null;
  failureText: string | null;
  mode: ChatMode;
  /** O que a busca achou; vazio num pedido de criação ou enquanto não carregou. */
  found: FoundItem[] | null;
  /** O que a frase pede para mudar, num pedido de editar. */
  changes: ChatChanges | null;
  step: OutgoingPhrase["step"];
  /** Só a frase recém-enviada mostra as etapas. */
  showsSteps: boolean;
};

export type ChatPlanSummary = {
  cardCount: number;
  hasPlan: boolean;
  envelopeOptions: Array<{ id: string; name: string }>;
  didNotUnderstand: boolean;
  unsupportedPieces: string[];
  /** Valores ditos que não entraram em cartão nenhum; `null` quando entraram todos. */
  leftOutText: string | null;
  confirmText: string;
  canConfirm: boolean;
};

export type BubbleSources = {
  requests: ChatSessionResponse["requests"];
  plan: ChatPlan | null;
  outgoing: OutgoingPhrase | null;
  /** As frases que o aviso de "gravado" já mostra. */
  justSavedIds: readonly string[];
};

function outcomeTextOf(request: ChatSessionResponse["requests"][number]): string | null {
  if (request.outcome === null) return null;
  if (request.outcome === "cancelled") return "Cancelado";
  const recorded = request.expenses
    .filter((expense) => expense.wasMarked)
    .map(({ description, amountInCents }) =>
      amountInCents === null
        ? description
        : `${description} ${Money.ofCents(amountInCents).format()}`,
    );
  return recorded.length === 0 ? "Gravado" : `Gravado: ${recorded.join(", ")}`;
}

function failureTextOf(reason: string | null): string {
  if (reason === "drafter-failed") return "Não consegui montar o plano. Nada foi gravado.";
  return failureMapper.toText(reason ?? "unknown");
}

const sentBubble = (id: string, phrase: string): BubbleView => ({
  id,
  phrase,
  status: "sent",
  outcomeText: null,
  failureText: null,
  mode: "create",
  found: null,
  changes: null,
  step: "acting",
  showsSteps: false,
});

/** A conversa: o que está guardado, o que está no plano e a frase que acabou de sair. */
function toBubbles({ requests, plan, outgoing, justSavedIds }: BubbleSources): BubbleView[] {
  const bubbles = requests.map((request) => ({
    ...sentBubble(request.id, request.phrase),
    outcomeText: justSavedIds.includes(request.id) ? null : outcomeTextOf(request),
    mode: request.mode,
    found: request.mode === "create" ? null : request.found,
    changes: request.changes ?? null,
  }));
  const add = (bubble: BubbleView) => {
    if (bubbles.every((shown) => shown.id !== bubble.id)) bubbles.push(bubble);
  };
  for (const { requestId, phrase } of plan?.requests ?? []) add(sentBubble(requestId, phrase));
  if (outgoing === null) return bubbles;

  add({ ...sentBubble(outgoing.requestId, outgoing.phrase), mode: outgoing.mode });
  const failureText = outgoing.status === "failed" ? failureTextOf(outgoing.reason) : null;
  return bubbles.map((bubble) =>
    bubble.id === outgoing.requestId
      ? {
          ...bubble,
          status: outgoing.status,
          step: outgoing.step,
          failureText,
          showsSteps: true,
        }
      : bubble,
  );
}

function toPlanSummary(board: ChatBoard | null): ChatPlanSummary {
  const cardCount = board?.cardCount ?? 0;
  const markedCount = board?.markedCount ?? 0;
  const hasPlan = cardCount > 0;
  const unsupportedPieces = board?.unsupportedPieces ?? [];
  const leftOut = (board?.amountsLeftOut ?? []).map((cents) => Money.ofCents(cents).format());
  return {
    cardCount,
    hasPlan,
    envelopeOptions: (board?.envelopes ?? []).map(({ id, name }) => ({ id, name })),
    didNotUnderstand: !hasPlan && unsupportedPieces.length > 0,
    unsupportedPieces,
    leftOutText: leftOut.length === 0 ? null : leftOut.join(", "),
    confirmText: markedCount > 0 ? `Confirmar ${markedCount} de ${cardCount}` : "Nada marcado",
    canConfirm: markedCount > 0,
  };
}

export const chatPageMapper = { toBubbles, toPlanSummary };
