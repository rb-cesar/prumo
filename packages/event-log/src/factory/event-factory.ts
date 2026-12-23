import type { z } from "zod";
import type { EventActor } from "../model/actor.ts";
import type { DomainEvent, NewEvent } from "../model/event.ts";
import { eventDefinitions } from "./registry.ts";

type Definition = (typeof eventDefinitions)[number];

export type EventType = Definition["type"];

export type EventData<Type extends EventType> = z.output<
  Extract<Definition, { type: Type }>["data"]
>;

export type EventDraft<Type extends EventType> = {
  subjectId: string;
  actor: EventActor;
  data: EventData<Type>;
};

/** Acha o especialista pelo `type` e deixa o resto com ele. */
function createEventFactory(definitions: readonly Definition[]) {
  const byType = new Map(definitions.map((definition) => [definition.type as string, definition]));

  function specialistOf(type: string): Definition {
    const definition = byType.get(type);
    if (definition === undefined) throw new Error(`unknown-event-type: ${type}`);
    return definition;
  }

  return {
    /** Recusa um `data` fora do formato do tipo. */
    create<Type extends EventType>(
      type: Type,
      { subjectId, actor, data }: EventDraft<Type>,
    ): NewEvent {
      const definition = specialistOf(type);
      return {
        type,
        subject: { kind: definition.subject, id: subjectId },
        actor,
        data: definition.data.parse(data),
      };
    },

    /** Confere o `data` do que veio guardado. */
    restore(event: DomainEvent): DomainEvent {
      return { ...event, data: specialistOf(event.type).data.parse(event.data) };
    },

    /** A frase do evento, sem o autor. */
    describe({ type, data }: NewEvent): string {
      const definition = specialistOf(type);
      // Cada especialista só recebe o `data` que ele mesmo conferiu.
      const describe = definition.describe as (checked: object) => string;
      return describe(definition.data.parse(data));
    },
  };
}

export const eventFactory = createEventFactory(eventDefinitions);
