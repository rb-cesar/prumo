import type { DomainEvent, NewEvent } from "../model/event.ts";

/** Guardar e ler, sem saber onde. */
export type EventStore = {
  /** Todos ou nenhum. */
  append(events: readonly NewEvent[]): Promise<void>;
  /** O que aconteceu com uma tarefa ou um milestone, do mais novo para o mais antigo. */
  listBySubject(subjectId: string): Promise<DomainEvent[]>;
  /** Os últimos acontecimentos, do mais novo para o mais antigo. */
  listRecent(limit: number): Promise<DomainEvent[]>;
  /** O que os fluxos ainda não leram, na ordem em que foi guardado. */
  listUnreadByFlows(): Promise<DomainEvent[]>;
  markReadByFlows(sequence: number): Promise<void>;
};
