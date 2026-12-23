import { generateId } from "@prumo/shared/helpers/ids";
import type {
  ChatMode,
  ChatPlan,
  ExpenseCardChange,
  TaskCardChange,
} from "@prumo/shared/schemas/chat.schema";
import { create } from "zustand";

/** O que a pessoa mudou num cartão e a API ainda não aplicou. */
export type CardEdit = ExpenseCardChange & TaskCardChange;

/** A última frase enviada na conversa, que aparece antes de a API responder. */
export type OutgoingPhrase = {
  requestId: string;
  phrase: string;
  mode: ChatMode;
  status: "sending" | "sent" | "failed";
  /** Em que etapa está, enquanto envia. */
  step: "understanding" | "acting";
  /** Por que falhou. */
  reason: string | null;
  stop: () => void;
};

type ChatData = {
  /** A conversa aberta. */
  sessionId: string;
  /** O que está na caixa de texto. */
  text: string;
  /** O que a próxima frase faz. */
  mode: ChatMode;
  /** O plano não confirmado de cada conversa. */
  plans: Record<string, ChatPlan>;
  outgoing: Record<string, OutgoingPhrase>;
  /** Por id do cartão. */
  edits: Record<string, CardEdit>;
};

type ChatState = ChatData & {
  openSession: (sessionId: string) => void;
  startSession: () => void;
  write: (text: string) => void;
  choose: (mode: ChatMode) => void;
  setPlan: (sessionId: string, plan: ChatPlan) => void;
  dropPlan: (sessionId: string) => void;
  setOutgoing: (sessionId: string, outgoing: OutgoingPhrase) => void;
  dropOutgoing: (sessionId: string) => void;
  edit: (cardId: string, change: CardEdit) => void;
  /** Tira o que já foi aplicado; o que a pessoa mudou depois continua. */
  dropEdit: (cardId: string, applied: CardEdit) => void;
};

export const initialChat = (): ChatData => ({
  sessionId: generateId(),
  text: "",
  mode: "create",
  plans: {},
  outgoing: {},
  edits: {},
});

function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _removed, ...rest } = record;
  return rest;
}

export const useChatStore = create<ChatState>()((set) => ({
  ...initialChat(),
  openSession: (sessionId) => set({ sessionId }),
  startSession: () => set({ sessionId: generateId() }),
  write: (text) => set({ text }),
  choose: (mode) => set({ mode }),
  setPlan: (sessionId, plan) => set(({ plans }) => ({ plans: { ...plans, [sessionId]: plan } })),
  dropPlan: (sessionId) => set(({ plans }) => ({ plans: without(plans, sessionId) })),
  setOutgoing: (sessionId, phrase) =>
    set(({ outgoing }) => ({ outgoing: { ...outgoing, [sessionId]: phrase } })),
  dropOutgoing: (sessionId) => set(({ outgoing }) => ({ outgoing: without(outgoing, sessionId) })),
  edit: (cardId, change) =>
    set(({ edits }) => ({ edits: { ...edits, [cardId]: { ...edits[cardId], ...change } } })),
  dropEdit: (cardId, applied) =>
    set(({ edits }) => {
      const current: CardEdit = edits[cardId] ?? {};
      const pending = Object.entries(current).filter(
        ([field, value]) => applied[field as keyof CardEdit] !== value,
      );
      if (pending.length === 0) return { edits: without(edits, cardId) };
      return { edits: { ...edits, [cardId]: Object.fromEntries(pending) } };
    }),
}));
