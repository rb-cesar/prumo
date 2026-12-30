import {
  type ChoiceSpec,
  type FieldContext,
  type FieldSpec,
  namedField,
  options,
  type Settings,
  textField,
  valueField,
} from "./field-spec";

const calendarField = ({ calendars }: FieldContext) =>
  namedField("calendar", "Agenda", calendars, "Conecte o Google em Integrações.");

const numberChoice = (key: string, label: string, pairs: Record<string, string>): ChoiceSpec => ({
  input: "choice",
  key,
  label,
  options: options(pairs),
  read: (settings) => String(settings[key] ?? ""),
  write: (settings, value) => ({ ...settings, [key]: value === "" ? null : Number(value) }),
});

const allDay: ChoiceSpec = {
  input: "choice",
  key: "isAllDay",
  label: "Dia inteiro",
  options: options({ no: "Não", yes: "Sim" }),
  read: (settings) => (settings.isAllDay ? "yes" : "no"),
  write: (settings, value) => ({ ...settings, isAllDay: value === "yes" }),
};

const eventField = valueField("event", "Qual evento", "text", "{evento}");

export function calendarFields(settings: Settings, context: FieldContext): FieldSpec[] {
  const operation = settings.operation as string;
  if (operation === "list") {
    const days = numberChoice("days", "Nos próximos", {
      "1": "1 dia",
      "7": "7 dias",
      "30": "30 dias",
    });
    return [calendarField(context), days];
  }
  if (operation === "get" || operation === "delete") return [eventField];
  const isNew = operation === "create";
  return [
    isNew ? calendarField(context) : eventField,
    textField("title", "Nome", { placeholder: "Pagar {titulo}" }),
    valueField("day", "Dia", "date", "25/01/2027 ou {prazo}"),
    allDay,
    ...(settings.isAllDay
      ? []
      : [
          valueField("time", "Hora", "time", "09:00"),
          numberChoice("duration", "Duração", { "30": "30 min", "60": "1 h", "120": "2 h" }),
        ]),
    textField("description", "Descrição", { multiline: true }),
    textField("location", "Local"),
    numberChoice("reminder", "Lembrete", {
      "": "Sem",
      "10": "10 min",
      "30": "30 min",
      "60": "1 h",
    }),
  ];
}
