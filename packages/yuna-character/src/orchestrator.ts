/*
 * Decide o que ela faz. O app entrega a situação inteira, sempre que algo muda, e daqui sai uma reação
 * por vez: o comando só vai quando há novidade.
 */

import type { ReactionName } from "./reactions.ts";

export interface Character {
  react(reaction: ReactionName): void;
  /** Os olhos acompanham o que se escreve. */
  follow(typedLength: number): void;
  talk(isTalking: boolean): void;
}

export type Reply = { id: string; reactions: readonly ReactionName[] };

export type Situation = {
  failed: boolean;
  answering: boolean;
  /** A resposta já tem texto chegando. */
  speaking: boolean;
  recording: boolean;
  /** O teclado está aberto. */
  keyboardOpen: boolean;
  typedLength: number;
  /** Quantas coisas já foram concluídas: quando sobe, ela comemora. */
  doneCount: number;
  /** A resposta que está chegando, ou acabou de chegar; `null` para conversa antiga. */
  reply: Reply | null;
};

/** O tempo mínimo de cada emoção na tela. */
export const HOLD_IN_MS = 1800;

const QUIET: Situation = {
  failed: false,
  answering: false,
  speaking: false,
  recording: false,
  keyboardOpen: false,
  typedLength: 0,
  doneCount: 0,
  reply: null,
};

/** O que cada toque nela provoca, em roda. */
const TOUCHES: readonly ReactionName[] = ["playful", "shy", "surprised", "giggling", "agreeing"];

export class Orchestrator {
  private readonly character: Character;
  private readonly queue: ReactionName[] = [];
  private situation: Situation = QUIET;
  private heard = { id: "", count: 0 };
  private touches = 0;
  private shown: ReactionName | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(character: Character) {
    this.character = character;
  }

  update(situation: Situation): void {
    const before = this.situation;
    this.situation = situation;
    this.listen(situation.reply);
    // Na primeira vez não há antes com que comparar: o que já estava feito não se comemora.
    if (before !== QUIET) this.notice(before, situation);
    if (situation.failed) this.stop();
    this.show();
    if (situation.speaking !== before.speaking) this.character.talk(situation.speaking);
    if (this.shown === "attentive" && situation.typedLength !== before.typedLength) {
      this.character.follow(situation.typedLength);
    }
  }

  /** Um toque passa na frente do que estiver na tela. */
  touch(): void {
    const reaction = TOUCHES[this.touches++ % TOUCHES.length];
    if (reaction === undefined) return;
    this.stop();
    this.queue.push(reaction);
    this.show();
  }

  /** Quando a tela sai, ou num erro: nada fica na fila. */
  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.queue.length = 0;
  }

  private notice(before: Situation, now: Situation): void {
    if (now.doneCount > before.doneCount) this.queue.push("happy");
    const finished = before.answering && !now.answering && !now.failed;
    if (finished && (now.reply?.reactions.length ?? 0) === 0) this.queue.push("pleased");
  }

  /** Só entram as reações que ainda não tinham chegado. */
  private listen(reply: Reply | null): void {
    if (reply === null) return;
    if (reply.id !== this.heard.id) this.heard = { id: reply.id, count: 0 };
    this.queue.push(...reply.reactions.slice(this.heard.count));
    this.heard.count = reply.reactions.length;
  }

  private show(): void {
    if (this.timer !== undefined) return; // uma emoção ainda está na tela
    const emotion = this.queue.shift();
    const reaction = emotion ?? this.resting();
    if (emotion !== undefined) {
      this.timer = setTimeout(() => {
        this.timer = undefined;
        this.show();
      }, HOLD_IN_MS);
    } else if (reaction === this.shown) return;
    this.shown = reaction;
    this.character.react(reaction);
  }

  /** Sem emoção na fila: o que vale agora, do mais ao menos importante. */
  private resting(): ReactionName {
    const { failed, answering, speaking, recording, keyboardOpen, typedLength } = this.situation;
    if (failed) return "worried";
    if (answering && !speaking) return "thinking";
    if (recording) return "listening";
    if (typedLength > 0) return "attentive";
    if (keyboardOpen) return "listening";
    return "idle";
  }
}
