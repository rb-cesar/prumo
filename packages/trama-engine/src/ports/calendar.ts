/* Porta: marcar e remarcar eventos na agenda. */

export type NewCalendarEvent = {
  /** Sempre o mesmo para o mesmo passo: repetir não cria outro evento. */
  id: string;
  title: string;
  /** `AAAA-MM-DD`, no fuso da pessoa. */
  date: string;
  /** `HH:MM`; `null` é o dia inteiro. */
  time: string | null;
  durationInMinutes: number;
  /** A tarefa que o evento representa. */
  taskId: string | null;
};

export type CalendarMove = {
  /** Qual evento; sem ele, vale o que está ligado à tarefa. */
  eventId: string | null;
  taskId: string | null;
  date: string;
  /** `null` mantém o horário que o evento já tem. */
  time: string | null;
};

export type CalendarOutcome = "done" | "event-not-found" | "not-connected";

export type CalendarActions = {
  create(event: NewCalendarEvent): Promise<CalendarOutcome>;
  move(move: CalendarMove): Promise<CalendarOutcome>;
};
