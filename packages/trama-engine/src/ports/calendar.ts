/* Porta: criar e mudar eventos na agenda. */

export type CalendarReminder = 10 | 30 | 60;

/** O que se pode escrever num evento. */
export type CalendarEventFields = {
  title: string;
  /** `AAAA-MM-DD`, no fuso da pessoa. */
  date: string;
  /** `HH:MM`; `null` é o dia inteiro. */
  time: string | null;
  durationInMinutes: number;
  description: string | null;
  location: string | null;
  reminderInMinutes: CalendarReminder | null;
};

export type NewCalendarEvent = CalendarEventFields & {
  /** Sempre o mesmo para o mesmo passo: repetir não cria outro evento. */
  id: string;
  calendarId: string;
  /** A tarefa que o evento representa. */
  taskId: string | null;
};

/** Só muda o que vier preenchido; `null` mantém o que o evento já tem. */
export type CalendarChange = {
  /** O campo `evento` que chegou: diz qual evento e de qual agenda. */
  event: string;
  title: string | null;
  date: string | null;
  time: string | null;
  isAllDay: boolean;
  durationInMinutes: number | null;
  description: string | null;
  location: string | null;
  reminderInMinutes: CalendarReminder | null;
};

export type CalendarOutcome = "done" | "event-not-found" | "not-connected";

/** Um evento como linha de uma lista. `evento` é o que as outras ações usam para achá-lo. */
export type ListedCalendarEvent = {
  evento: string;
  titulo: string;
  dia: string;
  inicio: string | null;
  fim: string | null;
  local: string;
  descricao: string;
};

export type CalendarActions = {
  /** Os próximos, do mais cedo para o mais tarde. Só lê. */
  list(calendarId: string, days: number): Promise<ListedCalendarEvent[] | "not-connected">;
  /** Só lê. */
  find(event: string): Promise<ListedCalendarEvent | "event-not-found" | "not-connected">;
  /** Apagar o que já não existe não é erro. */
  remove(event: string): Promise<CalendarOutcome>;
  create(event: NewCalendarEvent): Promise<CalendarOutcome>;
  change(change: CalendarChange): Promise<CalendarOutcome>;
};
