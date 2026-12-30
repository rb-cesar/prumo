import {
  type ChoiceSpec,
  choiceField,
  type DaysSpec,
  type FieldContext,
  type FieldSpec,
  namedField,
  namedOptions,
  options,
  type Settings,
  type TextSpec,
} from "./field-spec";

const time: TextSpec = {
  input: "text",
  key: "time",
  label: "Hora",
  placeholder: "18:00",
  read: (settings) => String(settings.time ?? ""),
  write: (settings, written) => ({ ...settings, time: written.trim().padStart(5, "0") }),
};

const weekdays: DaysSpec = {
  input: "weekdays",
  key: "weekdays",
  label: "Em quais dias (nenhum é todo dia)",
  read: (settings) => (settings.weekdays as number[] | undefined) ?? [],
  write: (settings, days) => ({ ...settings, weekdays: days }),
};

const minutesBefore: ChoiceSpec = {
  input: "choice",
  key: "minutesBefore",
  label: "Quanto antes",
  options: options({ "10": "10 min", "30": "30 min", "60": "1 h" }),
  read: (settings) => String(settings.minutesBefore),
  write: (settings, value) => ({ ...settings, minutesBefore: Number(value) }),
};

const daysBefore: ChoiceSpec = {
  input: "choice",
  key: "daysBefore",
  label: "Quantos dias antes",
  options: options({ "0": "No dia", "1": "1 dia", "3": "3 dias", "7": "7 dias" }),
  read: (settings) => String(settings.daysBefore),
  write: (settings, value) => ({ ...settings, daysBefore: Number(value) }),
};

type Build = (settings: Settings, context: FieldContext) => FieldSpec[];

export const TRIGGER_FIELDS: Record<string, Build> = {
  "manual-trigger": () => [],
  "schedule-trigger": () => [time, weekdays],
  "task-trigger": (settings, { tasks }) => [
    choiceField("taskId", "Tarefa", namedOptions(tasks), "Ainda não há tarefas."),
    choiceField(
      "event",
      "Quando",
      options({
        completed: "For concluída",
        reopened: "For reaberta",
        "due-changed": "Mudar o prazo",
        "amount-changed": "Mudar o valor",
        "due-soon": "O prazo estiver chegando",
      }),
    ),
    ...(settings.event === "due-soon" ? [daysBefore] : []),
  ],
  "milestone-trigger": (_settings, { milestones }) => [
    choiceField("milestoneId", "Milestone", namedOptions(milestones), "Ainda não há milestones."),
    choiceField(
      "event",
      "Quando",
      options({ created: "Ganhar uma tarefa", closed: "Uma tarefa for concluída" }),
    ),
  ],
  "calendar-trigger": (settings, { calendars }) => [
    namedField("calendar", "Agenda", calendars, "Conecte o Google em Integrações."),
    choiceField(
      "event",
      "Quando um evento",
      options({ created: "For criado", changed: "Mudar", starting: "Estiver para começar" }),
    ),
    ...(settings.event === "starting" ? [minutesBefore] : []),
  ],
  "github-trigger": (_settings, { repositories }) => [
    choiceField(
      "repository",
      "Repositório",
      repositories.map((name) => ({ value: name, label: name })),
      "Conecte o GitHub em Integrações.",
    ),
    choiceField(
      "event",
      "Quando",
      options({
        "issue-opened": "Uma issue abrir",
        "issue-closed": "Uma issue fechar",
        "pr-opened": "Um pull request abrir",
        "pr-merged": "Um pull request entrar",
      }),
    ),
  ],
};
