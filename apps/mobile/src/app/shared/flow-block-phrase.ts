/*
 * A frase de cada bloco, com as palavras que a pessoa toca para mudar. Cada escolha já traz o bloco como
 * ele fica: quem desenha só entrega o escolhido de volta.
 */

import { Money } from "@prumo/shared/helpers/money";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type {
  ConditionTest,
  FlowNode,
  FlowNodeType,
  FlowSettingsOf,
  InspectedBlock,
  InspectedScript,
} from "trama-engine/editor";

type Option<Choice> = { label: string; isSelected: boolean; choice: Choice };

/** O valor que se escreve, quando as opções não bastam. */
type Field<Choice> = {
  kind: "text" | "time" | "money";
  label: string;
  value: string;
  /** `null` se o que foi escrito não serve. */
  choiceOf: (value: string) => Choice | null;
};

type Part<Choice> =
  | { kind: "text"; text: string; isMissing: boolean }
  | {
      kind: "word";
      key: string;
      text: string;
      /** Falta escolher ou escrever. */
      isMissing: boolean;
      options: Array<Option<Choice>>;
      field: Field<Choice> | null;
    };

export type PhrasePart = Part<FlowNode>;
export type PhraseWord = Extract<PhrasePart, { kind: "word" }>;

const text = (value: string, isMissing = false) =>
  ({ kind: "text", text: value, isMissing }) as const;

type WordInput<Choice> = {
  key: string;
  options: Array<Option<Choice>>;
  field?: Field<Choice> | null;
  /** O texto da palavra; sem ele, é o da opção escolhida. */
  text?: string | undefined;
};

/** Sem opção escolhida nem texto, a palavra pede uma escolha. */
function word<Choice>({ key, options, field = null, ...input }: WordInput<Choice>): Part<Choice> {
  const chosen = input.text ?? options.find((option) => option.isSelected)?.label;
  const isMissing = chosen === undefined || chosen === "";
  return { kind: "word", key, text: isMissing ? "escolha" : chosen, isMissing, options, field };
}

/** Uma opção para cada valor de um ajuste, na ordem dada. */
function choices<Settings, Key extends keyof Settings>(
  settings: Settings,
  key: Key,
  labels: ReadonlyArray<readonly [Settings[Key], string]>,
): Array<Option<Settings>> {
  return labels.map(([value, label]) => ({
    label,
    isSelected: settings[key] === value,
    choice: { ...settings, [key]: value },
  }));
}

function milestoneWord<Settings extends { milestoneId: string | null }>(
  settings: Settings,
  milestones: readonly Milestone[],
  noneLabel: string,
  prefix = "",
): Part<Settings> {
  return word({
    key: "milestone",
    options: choices(settings, "milestoneId", [
      [null, noneLabel],
      ...milestones.map(({ id, title }) => [id, `${prefix}${title}`] as const),
    ]),
  });
}

/** O nome do que chegou ou um texto que a pessoa escreve. */
function writtenWord<Key extends string, Settings extends Record<Key, string | null>>(
  settings: Settings,
  key: Key,
  fieldLabel: string,
): Part<Settings> {
  const written: string | null = settings[key];
  const withText = (value: string | null): Settings => ({ ...settings, [key]: value });
  return word({
    key,
    text: written === null ? undefined : written.trim() === "" ? "" : `“${written}”`,
    options: [
      { label: "o nome do que chegou", isSelected: written === null, choice: withText(null) },
      { label: "outro texto", isSelected: written !== null, choice: withText(written ?? "") },
    ],
    field:
      written === null
        ? null
        : { kind: "text", label: fieldLabel, value: written, choiceOf: withText },
  });
}

const DAILY_TIMES = ["08:00", "12:00", "18:00"];

/** "08:00" vira "8:00". */
const shortTime = (time: string) => time.replace(/^0/, "");

function conditionLabels(amountInCents: number): Array<readonly [ConditionTest, string]> {
  return [
    ["has-due-date", "tem prazo"],
    ["due-today", "vence hoje"],
    ["overdue", "está atrasada"],
    ["has-money", "tem valor"],
    ["above-amount", `passa de ${Money.ofCents(amountInCents).format()}`],
    ["high-priority", "é prioridade alta"],
  ];
}

type PhraseMaker<Type extends FlowNodeType> = (
  settings: FlowSettingsOf<Type>,
  milestones: readonly Milestone[],
) => Array<Part<FlowSettingsOf<Type>>>;

const PHRASES: { [Type in Exclude<FlowNodeType, "script">]: PhraseMaker<Type> } = {
  "task-created": (settings, milestones) => [
    text("Quando eu criar uma tarefa em "),
    milestoneWord(settings, milestones, "qualquer milestone"),
  ],
  "task-closed": (settings, milestones) => [
    text("Quando eu fechar uma tarefa de "),
    milestoneWord(settings, milestones, "qualquer milestone"),
  ],
  daily: (settings) => [
    text("Todo dia, às "),
    word({
      key: "time",
      text: shortTime(settings.time),
      options: choices(
        settings,
        "time",
        DAILY_TIMES.map((time) => [time, shortTime(time)] as const),
      ),
      field: {
        kind: "time",
        label: "Outro horário",
        value: settings.time,
        choiceOf: (time) => (time === "" ? null : { time }),
      },
    }),
  ],
  "event-created": () => [text("Quando um evento for criado na agenda")],
  "event-changed": (settings) => [
    text("Quando "),
    word({
      key: "which",
      options: choices(settings, "which", [
        ["linked", "um evento ligado a uma tarefa"],
        ["any", "qualquer evento"],
      ]),
    }),
    text(" for remarcado ou cancelado"),
  ],
  "event-starting": (settings) => [
    text("Quando faltar "),
    word({
      key: "minutes",
      options: choices(settings, "minutesBefore", [
        [10, "10 minutos"],
        [30, "30 minutos"],
        [60, "1 hora"],
      ]),
    }),
    text(" para um evento"),
  ],
  "create-event": (settings) => [
    text("Marcar um evento chamado "),
    writtenWord(settings, "title", "Nome do evento"),
    text(" no dia do prazo que chegou, com "),
    word({
      key: "duration",
      options: choices(settings, "durationInMinutes", [
        [30, "30 minutos"],
        [60, "1 hora"],
        [120, "2 horas"],
      ]),
    }),
  ],
  "move-event": (settings) => [
    text("Remarcar o evento para "),
    word({
      key: "change",
      options: choices(settings, "change", [
        ["tomorrow", "amanhã"],
        ["in-one-week", "daqui a 1 semana"],
        ["received", "o prazo que chegou"],
      ]),
    }),
  ],
  condition: (settings) => [
    text("A tarefa "),
    word({
      key: "test",
      options: choices(settings, "test", conditionLabels(settings.amountInCents)),
      field:
        settings.test === "above-amount"
          ? {
              kind: "money",
              label: "Valor",
              value: (settings.amountInCents / 100).toFixed(2).replace(".", ","),
              choiceOf(value) {
                const money = Money.parse(value);
                return money === null ? null : { ...settings, amountInCents: money.cents };
              },
            }
          : null,
    }),
    text("?"),
  ],
  wait: (settings) => [
    text("Esperar "),
    word({
      key: "duration",
      options: choices(settings, "duration", [
        ["one-hour", "1 hora"],
        ["one-day", "1 dia"],
        ["until-monday", "até segunda, às 8:00"],
      ]),
    }),
    text(" e continuar"),
  ],
  "create-task": (settings, milestones) => [
    text("Criar uma tarefa "),
    milestoneWord(settings, milestones, "sem milestone", "em "),
    text(", com "),
    writtenWord(settings, "title", "Nome da tarefa"),
    text(", "),
    word({
      key: "due",
      options: choices(settings, "hasReceivedDueDate", [
        [false, "sem prazo"],
        [true, "com o prazo que chegou"],
      ]),
    }),
    text(", "),
    word({
      key: "money",
      options: choices(settings, "hasReceivedMoney", [
        [false, "sem valor"],
        [true, "com o valor que chegou"],
      ]),
    }),
    text(" e "),
    word({
      key: "closed",
      options: choices(settings, "isBornClosed", [
        [false, "aberta"],
        [true, "já fechada"],
      ]),
    }),
  ],
  "change-due-date": (settings) => [
    text("Mudar o prazo da tarefa para "),
    word({
      key: "change",
      options: choices(settings, "change", [
        ["tomorrow", "amanhã"],
        ["in-one-week", "daqui a 1 semana"],
        ["received", "o prazo que chegou"],
      ]),
    }),
  ],
  notify: (settings) => [
    text("Me avisar "),
    word({
      key: "time",
      options: choices(settings, "time", [
        ["now", "agora"],
        ["at-18", "às 18:00"],
        ["tomorrow-morning", "amanhã, às 8:00"],
      ]),
    }),
    text(": "),
    writtenWord(settings, "text", "Texto do aviso"),
  ],
};

/** O primeiro comentário do código, que é como a pessoa conta o que ele faz. */
function scriptPhrase({ error, sampleOutput, undeliveredNames }: InspectedScript, body: string) {
  if (error !== null) return text("O código tem um erro", true);
  if (sampleOutput !== null && undeliveredNames.length > 0) {
    return text(`Falta entregar: ${undeliveredNames.join(", ")}`, true);
  }
  return text(/^\s*\/\/\s*(.+)/.exec(body)?.[1] ?? "Recebe, trata e entrega");
}

function withNode<Settings>(part: Part<Settings>, node: FlowNode): PhrasePart {
  if (part.kind === "text") return part;
  // Os ajustes saíram da frase deste mesmo bloco: o tipo continua certo.
  const nodeWith = (settings: Settings) => ({ ...node, settings }) as unknown as FlowNode;
  const { field } = part;
  return {
    ...part,
    options: part.options.map((option) => ({ ...option, choice: nodeWith(option.choice) })),
    field:
      field === null
        ? null
        : {
            ...field,
            choiceOf(value) {
              const settings = field.choiceOf(value);
              return settings === null ? null : nodeWith(settings);
            },
          },
  };
}

export function phraseOf(
  { node, script }: Pick<InspectedBlock, "node" | "script">,
  milestones: readonly Milestone[],
): PhrasePart[] {
  if (node.type === "script") {
    return script === null ? [] : [scriptPhrase(script, node.settings.body)];
  }
  const makePhrase = PHRASES[node.type] as PhraseMaker<typeof node.type>;
  return makePhrase(node.settings as never, milestones).map((part) => withNode(part, node));
}
