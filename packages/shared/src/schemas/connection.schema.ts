import { z } from "zod";

/**
 * `unavailable`: a API ainda não tem as credenciais do Google. `expired`: o Google recusou o acesso e
 * é preciso conectar de novo.
 */
export const calendarStatusSchema = z.enum(["unavailable", "disconnected", "connected", "expired"]);
export type CalendarStatus = z.output<typeof calendarStatusSchema>;

export type CalendarConnectionResponse = { status: CalendarStatus };
export type CalendarsResponse = { calendars: { id: string; name: string }[] };
export type CalendarAuthorizationResponse = { url: string };
export type ConnectionRefusal = "calendar-unavailable";
