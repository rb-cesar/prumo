import { useCalendarListQuery } from "@/queries/connection.queries";

export type CalendarChoice = { id: string; name: string };

export function useCalendarSelect(
  value: CalendarChoice | null,
  onChange: (value: CalendarChoice | null) => void,
) {
  const listed = useCalendarListQuery();
  const calendars = listed ?? [];
  // A agenda já escolhida continua na lista mesmo sem conexão.
  const isMissing = value !== null && !calendars.some((calendar) => calendar.id === value.id);
  const options = isMissing ? [value, ...calendars] : calendars;

  return {
    view: { calendars: options, isEmpty: listed !== null && listed.length === 0 },
    actions: {
      choose: (id: string) => onChange(options.find((calendar) => calendar.id === id) ?? null),
    },
  };
}
