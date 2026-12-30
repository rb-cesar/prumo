/** A casca, igual para todo evento. Só o `data` muda de um tipo para outro. */

import type { EventActor } from "./actor.ts";

export type SubjectKind = "task" | "milestone";

export type EventSubject = { kind: SubjectKind; id: string };

/** O evento que acabou de acontecer, ainda sem guardar. */
export type NewEvent = {
  type: string;
  subject: EventSubject;
  actor: EventActor;
  data: Record<string, unknown>;
};

/** O evento guardado: quem guarda dá o `id`, a ordem e o instante. */
export type DomainEvent = NewEvent & {
  id: string;
  /** Cresce a cada evento; diz a ordem em que foi guardado. */
  sequence: number;
  /** O instante, em ISO 8601. */
  at: string;
};
