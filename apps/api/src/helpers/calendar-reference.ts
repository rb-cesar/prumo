/*
 * O campo `evento` de um fluxo diz o evento e a agenda dele, numa coisa só: um Node que repassa só esse
 * campo continua sabendo onde mudar. O id de um evento não tem "|".
 */

export const eventReference = (calendarId: string, eventId: string) => `${eventId}|${calendarId}`;

export function parseEventReference(reference: string) {
  const separator = reference.indexOf("|");
  if (separator < 0) return null;
  return { eventId: reference.slice(0, separator), calendarId: reference.slice(separator + 1) };
}
