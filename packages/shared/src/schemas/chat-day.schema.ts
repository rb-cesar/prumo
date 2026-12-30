/* A conversa por dias: o que a Yuna responde sobre eles e a regra que o app também precisa saber. */

/** O dia só vira depois desta pausa: quem atravessa a meia-noite conversando segue na mesma. */
export const IDLE_BEFORE_NEW_DAY_IN_MS = 30 * 60_000;

/** `day` é "AAAA-MM-DD"; `preview` é o começo da conversa. */
export type ChatDay = { day: string; preview: string; isCurrent: boolean };

export type ChatDaysResponse = { days: ChatDay[] };

/** As mensagens como o chat as guarda; quem lê sabe o formato delas. */
export type ChatDayResponse = { messages: unknown[] };

export type TurnChatDayResponse = { isChatEmpty: boolean };
