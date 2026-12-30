/*
 * A frase de cada bloco, com as palavras que a pessoa toca para mudar. Cada escolha já traz o bloco como
 * ele fica: quem desenha só entrega o escolhido de volta.
 */

import { describeDay } from "@prumo/shared/helpers/day-labels";
import { Money } from "@prumo/shared/helpers/money";
import type { Milestone } from "@prumo/shared/schemas/milestone.schema";
import type {
  FlowNode,
  FlowNodeOf,
  FlowNodeType,
  FlowSettingsOf,
  InspectedBlock,
  MilestoneTriggerEvent,
  TaskTriggerEvent,
  TextSource,
} from "trama-engine/editor";
import { localToday } from "@/helpers/local-today";
import { calendarActionPhrase, calendarTriggerPhrase } from "./calendar-phrases";
import { conditionPhrase } from "./condition-phrases";
import { chosen, type Option, type Part, type PhrasePart, text, word } from "./flow-phrase-parts";
import { gitHubActionPhrase, gitHubTriggerPhrase } from "./github-phrases";
import { driveActionPhrase, sheetsActionPhrase, sheetsTriggerPhrase } from "./google-files-phrases";
import { filterPhrase, mapPhrase } from "./list-phrases";

export type { PhrasePart, PhraseWord } from "./flow-phrase-parts";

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

const DAILY_TIMES = ["08:00", "12:00", "18:00"];

/** "08:00" vira "8:00". */
const shortTime = (time: string) => time.replace(/^0/, "");

/** O que se precisa saber de fora para escrever uma frase. */
export type PhraseContext = {
  milestones: readonly Milestone[];
  tasks: ReadonlyArray<{ id: string; title: string }>;
};

const titleOf = (tasks: PhraseContext["tasks"], taskId: string | null) =>
  tasks.find((task) => task.id === taskId)?.title;

/** Como cada escolha do Trigger de Tarefa se lê, antes e depois do nome da tarefa. */
const TASK_EVENT_PHRASES: Record<TaskTriggerEvent, readonly [string, string]> = {
  completed: ["Quando a tarefa ", " for concluída"],
  reopened: ["Quando a tarefa ", " for reaberta"],
  "due-changed": ["Quando a tarefa ", " mudar de prazo"],
  "amount-changed": ["Quando a tarefa ", " mudar de valor"],
  "due-soon": ["Quando o prazo da tarefa ", " estiver chegando"],
};

export const DAYS_BEFORE_LABELS = [
  [0, "no próprio dia"],
  [1, "1 dia antes"],
  [3, "3 dias antes"],
  [7, "7 dias antes"],
] as const;

export const MILESTONE_EVENT_LABELS: Record<MilestoneTriggerEvent, string> = {
  created: "criada",
  closed: "concluída",
};

const moneyText = (value: string | number) =>
  Money.ofCents(Math.round(Number(value) * 100)).format();

const dayText = (value: string | number) => describeDay(String(value), localToday()).toLowerCase();

const quotedText = (value: string | number) => `“${value}”`;

/** Como se lê um campo de Action; `undefined` enquanto falta escolher ou escrever. */
function sourceText(
  source: TextSource | null,
  format: (value: string | number) => string,
): string | undefined {
  if (source === null) return undefined;
  if (source.from === "template") {
    const written = source.parts.map((part) => ("text" in part ? part.text : `[${part.field}]`));
    return `“${written.join("").trim()}”`;
  }
  if (source.from === "field") return `o que vier em “${source.name}”`;
  return source.value === "" ? undefined : format(source.value);
}

const titleOfMilestone = (milestones: readonly Milestone[], milestoneId: string | null) =>
  milestones.find((milestone) => milestone.id === milestoneId)?.title;

function milestoneActionPhrase(
  { milestoneId, title, dueDate, amount, direction }: FlowSettingsOf<"milestone-action">,
  { milestones }: PhraseContext,
): Array<Part<FlowSettingsOf<"milestone-action">>> {
  const due =
    dueDate === null ? [] : [text(", prazo "), chosen("due", sourceText(dueDate, dayText))];
  const money =
    amount === null
      ? []
      : [
          text(direction === "expense" ? ", despesa de " : ", receita de "),
          chosen("amount", sourceText(amount, moneyText)),
        ];
  return [
    text("Criar a tarefa "),
    chosen("title", sourceText(title, quotedText)),
    text(" no milestone "),
    chosen("milestone", titleOfMilestone(milestones, milestoneId)),
    ...due,
    ...money,
  ] as Array<Part<FlowSettingsOf<"milestone-action">>>;
}

type PhraseMaker<Type extends FlowNodeType> = (
  settings: FlowSettingsOf<Type>,
  context: PhraseContext,
) => Array<Part<FlowSettingsOf<Type>>>;

const PHRASES: { [Type in Exclude<FlowNodeType, "node">]: PhraseMaker<Type> } = {
  "manual-trigger": () => [text("Quando eu tocar em Rodar")],
  "milestone-trigger": ({ milestoneId, event }, { milestones }) => [
    text("Quando uma tarefa for "),
    chosen("event", event === null ? undefined : MILESTONE_EVENT_LABELS[event]),
    text(" no milestone "),
    chosen("milestone", titleOfMilestone(milestones, milestoneId)),
  ],
  "schedule-trigger": (settings) => [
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
  "task-trigger": ({ taskId, event }, { tasks }) => {
    if (event === null) return [text("Quando a tarefa "), chosen("task", titleOf(tasks, taskId))];
    const [before, after] = TASK_EVENT_PHRASES[event];
    return [text(before), chosen("task", titleOf(tasks, taskId)), text(after)];
  },
  "task-action": (settings, { tasks }) => {
    const { operation, target } = settings;
    if (operation === null) return [chosen("operation", undefined)];
    if (operation === "create") {
      return [text("Criar a tarefa "), chosen("title", sourceText(settings.title, quotedText))];
    }
    if (operation === "create-each") {
      return [
        text("Criar uma tarefa para cada item de "),
        chosen("list", settings.list ?? undefined),
      ];
    }
    const task =
      target.from === "flow"
        ? "a tarefa que chegou"
        : titleOf(tasks, target.from === "task" ? target.taskId : null);
    if (operation === "complete") return [text("Concluir "), chosen("task", task)];
    const what = operation === "change-due-date" ? "o prazo" : "o valor";
    return [
      text(`Mudar ${what} de `),
      chosen("task", task),
      text(" para "),
      chosen(
        "value",
        sourceText(settings.value, operation === "change-amount" ? moneyText : dayText),
      ),
    ];
  },
  "calendar-trigger": calendarTriggerPhrase,
  "calendar-action": calendarActionPhrase,
  condition: conditionPhrase,
  filter: filterPhrase,
  map: mapPhrase,
  "milestone-action": milestoneActionPhrase,
  "github-trigger": gitHubTriggerPhrase,
  "github-action": gitHubActionPhrase,
  "sheets-action": sheetsActionPhrase,
  "sheets-trigger": sheetsTriggerPhrase,
  "drive-action": driveActionPhrase,
  "gmail-trigger": () => [text("Quando chegar um e-mail")],
  "gmail-action": () => [text("Ver os e-mails")],
  "notice-action": ({ message }) => [
    text("Me avisar: "),
    chosen("message", sourceText(message, quotedText)),
  ],
};

/** O primeiro comentário do código, que é como a pessoa conta o que ele faz. */
function codePhrase({ settings }: FlowNodeOf<"node">, error: string | null) {
  if (error !== null) return text("O código tem um erro", true);
  return text(/^\s*\/\/\s*(.+)/.exec(settings.body)?.[1] ?? "Seu código");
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
  { node, error }: Pick<InspectedBlock, "node" | "error">,
  context: PhraseContext,
): PhrasePart[] {
  if (node.type === "node") return [codePhrase(node, error)];
  const makePhrase = PHRASES[node.type] as PhraseMaker<typeof node.type>;
  return makePhrase(node.settings as never, context).map((part) => withNode(part, node));
}
